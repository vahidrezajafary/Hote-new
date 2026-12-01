"""Private same-installation backup worker. Exposed only through an authenticated Unix socket."""
import os,json,pathlib,subprocess,hashlib,hmac,zipfile,shutil,threading,time,uuid,socketserver,http.server,stat
ROOT=pathlib.Path(os.environ.get('ELY_BACKUP_ROOT','/opt/ely/panel-backups'))
SOCKET=os.environ.get('ELY_BACKUP_SOCKET','/run/ely-backup/service.sock')
INSTANCE=pathlib.Path(os.environ.get('ELY_INSTANCE','/opt/ely/instances/main'))
PREFIX=os.environ.get('ELY_PROJECT','ely_main'); DB=os.environ.get('ELY_DATABASE','hotel')
KEY=os.environ.get('HOTEL_CONTROL_KEY','').encode()
LIMIT=2*1024**3
LOCK=threading.Lock()
STATE={'status':'idle'}
def run(args,**kw):return subprocess.run(args,check=True,stdout=kw.pop('stdout',subprocess.PIPE),stderr=subprocess.PIPE,timeout=600,**kw)
def docker(*args,**kw):return run(['docker',*args],**kw)
def sql(q):return docker('exec','-i',PREFIX+'-db-1','psql','-U','supabase_admin','-d','postgres','-At','-v','ON_ERROR_STOP=1',input=q.encode()).stdout.decode().strip()
def image():return docker('inspect',PREFIX+'-app-1','--format','{{.Image}}').stdout.decode().strip()
def volume(service,dest):
 mounts=json.loads(docker('inspect',PREFIX+'-'+service+'-1','--format','{{json .Mounts}}').stdout)
 return pathlib.Path(next(m['Source'] for m in mounts if m['Destination']==dest))
def digest(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def status(**kw):
 STATE.update(kw);ROOT.mkdir(parents=True,exist_ok=True)
 (ROOT/'status.tmp').write_text(json.dumps(STATE));os.replace(ROOT/'status.tmp',ROOT/'status.json')
def writers():
 names=docker('ps','--format','{{.Names}}').stdout.decode().splitlines()
 return [n for n in names if n.startswith(PREFIX+'-') and n not in [PREFIX+'-db-1',PREFIX+'-gateway-1']]
def stop():
 names=writers()
 if names:
  try:docker('stop','-t','20',*names)
  except:
   docker('start',*names);raise
 return names
def start(names):
 if names:docker('start',*names)
def identity():
 p=ROOT/'installation-id'
 if not p.exists():p.write_text(str(uuid.uuid4()))
 return p.read_text().strip()
def backup():
 if shutil.disk_usage(ROOT).free < 3*1024**3:raise ValueError('insufficient_disk_space')
 bid=time.strftime('%Y%m%dT%H%M%SZ',time.gmtime())+'-'+uuid.uuid4().hex[:8]
 folder=ROOT/('stage-'+bid);folder.mkdir();names=[]
 try:
  status(phase='snapshot')
  names=stop()
  with (folder/'hotel.dump').open('wb') as f:docker('exec',PREFIX+'-db-1','pg_dump','-U','supabase_admin','-d',DB,'-Fc',stdout=f)
  shutil.copytree(volume('storage','/var/lib/storage'),folder/'storage')
  shutil.copytree(volume('app','/var/lib/ely/menu-locales'),folder/'menu-locales')
  shutil.copytree(INSTANCE,folder/'instance-config')
  docker('cp',PREFIX+'-app-1:/app/.output/public',str(folder/'app-public'))
 finally:start(names)
 try:
  status(phase='compressing')
  manifest={'format':1,'installation':identity(),'image':image(),'created':time.time(),'files':{p.relative_to(folder).as_posix():digest(p) for p in folder.rglob('*') if p.is_file()}}
  raw=json.dumps(manifest,sort_keys=True,separators=(',',':')).encode()
  (folder/'manifest.json').write_bytes(raw);(folder/'signature').write_text(hmac.new(KEY,raw,hashlib.sha256).hexdigest())
  dest=ROOT/(bid+'.zip');tmp=ROOT/(bid+'.partial')
  with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED,compresslevel=3,allowZip64=True) as z:
   for p in folder.rglob('*'):
    if p.is_file():z.write(p,p.relative_to(folder))
  with zipfile.ZipFile(tmp) as z:
   if z.testzip():raise ValueError('archive_corrupt')
  os.replace(tmp,dest)
  (ROOT/(bid+'.json')).write_text(json.dumps({'id':bid,'created':manifest['created'],'bytes':dest.stat().st_size,'sha256':digest(dest),'image':manifest['image']}))
  return bid
 finally:shutil.rmtree(folder,ignore_errors=True)
def validate(path,folder):
 with zipfile.ZipFile(path) as z:
  infos=z.infolist();names=[i.filename for i in infos]
  if len(names)!=len(set(names)) or len(names)>100000 or sum(i.file_size for i in infos)>10*1024**3:raise ValueError('archive_limits')
  for i in infos:
   p=pathlib.PurePosixPath(i.filename)
   if p.is_absolute() or '..' in p.parts or '\\' in i.filename or stat.S_ISLNK(i.external_attr>>16):raise ValueError('unsafe_archive')
  if z.getinfo('manifest.json').file_size>20*1024**2:raise ValueError('manifest_limits')
  raw=z.read('manifest.json');sig=z.read('signature')
  if not hmac.compare_digest(sig.decode(),hmac.new(KEY,raw,hashlib.sha256).hexdigest()):raise ValueError('signature_invalid')
  m=json.loads(raw)
  if m['format']!=1 or m['installation']!=identity() or m['image']!=image():raise ValueError('installation_or_version_mismatch')
  if set(names)!=set(m['files'])|{'manifest.json','signature'}:raise ValueError('manifest_mismatch')
  z.extractall(folder)
  for part in ['storage','menu-locales']:(folder/part).mkdir(exist_ok=True)
  if any(digest(folder/n)!=h for n,h in m['files'].items()):raise ValueError('checksum_mismatch')
 return m
def prepare(bid):
 folder=ROOT/('restore-'+bid)
 if folder.exists():shutil.rmtree(folder)
 oldmeta=ROOT/(bid+'.validated.json')
 if oldmeta.exists():
  previous=json.loads(oldmeta.read_text())['database']
  sql('DROP DATABASE IF EXISTS '+previous+' WITH (FORCE);');oldmeta.unlink()
 folder.mkdir();m=validate(ROOT/(bid+'.zip'),folder)
 staging='ely_restore_'+uuid.uuid4().hex[:12]
 try:
  sql('CREATE DATABASE '+staging+' OWNER postgres TEMPLATE template0;')
  # Supabase extension event triggers must be created as their original postgres owner.
  with (folder/'hotel.dump').open('rb') as f:toc=docker('exec','-i',PREFIX+'-db-1','pg_restore','--list',stdin=f).stdout.decode()
  normal=[];events=[]
  for line in toc.splitlines():
   (events if ' EVENT TRIGGER ' in line else normal).append(line)
  for label,lines,role in [('normal',normal,None),('events',events,'postgres')]:
   local=folder/(label+'.list');local.write_text('\n'.join(lines)+'\n');remote='/tmp/'+staging+'-'+label+'.list'
   docker('cp',str(local),PREFIX+'-db-1:'+remote)
   try:
    args=['exec','-i',PREFIX+'-db-1','pg_restore','-U','supabase_admin','-d',staging,'--exit-on-error','-L',remote]
    if role:args+=['--role',role]
    with (folder/'hotel.dump').open('rb') as f:docker(*args,stdin=f)
   finally:docker('exec',PREFIX+'-db-1','rm','-f',remote)
  result=docker('exec',PREFIX+'-db-1','psql','-U','supabase_admin','-d',staging,'-At','-c',"SELECT count(*) FROM public.app_config WHERE id='installation_acl';").stdout.decode().strip()
  if result!='1':raise ValueError('installation_acl_missing')
  docker('exec',PREFIX+'-db-1','psql','-U','supabase_admin','-d',staging,'-v','ON_ERROR_STOP=1','-c',"UPDATE public.hotel_print_agents SET revoked=true; UPDATE public.hotel_print_jobs SET status='failed',error='restore_requires_review' WHERE status IN ('pending','leased'); DELETE FROM public.hotel_print_pairings;")
  (ROOT/(bid+'.validated.json')).write_text(json.dumps({'database':staging,'image':m['image'],'sha256':digest(ROOT/(bid+'.zip'))}))
  return bid
 except:
  sql('DROP DATABASE IF EXISTS '+staging+' WITH (FORCE);');raise

def restore(bid):
 meta=json.loads((ROOT/(bid+'.validated.json')).read_text())
 if meta['image']!=image() or meta['sha256']!=digest(ROOT/(bid+'.zip')):raise ValueError('revalidate_required')
 # A fresh pre-restore snapshot is mandatory. The staged database was already restored and checked.
 safety=backup();status(phase='restoring',safetyBackup=safety)
 names=stop();old='ely_previous_'+uuid.uuid4().hex[:12];staging=meta['database'];swapped=False;moved=[];swapid=uuid.uuid4().hex[:12]
 try:
  sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('"+DB+"','"+staging+"') AND pid<>pg_backend_pid();")
  sql('ALTER DATABASE '+DB+' RENAME TO '+old+';')
  try:sql('ALTER DATABASE '+staging+' RENAME TO '+DB+';');swapped=True
  except:sql('ALTER DATABASE '+old+' RENAME TO '+DB+';');raise
  for service,dest,part in [('storage','/var/lib/storage','storage'),('app','/var/lib/ely/menu-locales','menu-locales')]:
   target=volume(service,dest);previous=target.parent/('_previous_'+swapid);new=target.parent/('_incoming_'+swapid)
   shutil.copytree(ROOT/('restore-'+bid)/part,new)
   # Preserve volume ownership; ZIP does not preserve uid/gid.
   owner=target.stat()
   for p in [new,*new.rglob('*')]:os.chown(p,owner.st_uid,owner.st_gid)
   os.rename(target,previous)
   try:os.rename(new,target)
   except:
    os.rename(previous,target);raise
   moved.append((target,previous))
  start(names)
  time.sleep(8)
  run(['curl','-fsS','--max-time','15','http://127.0.0.1:8080/login'])
  (ROOT/(bid+'.validated.json')).unlink()
  status(previousDatabase=old,phase='restored',safetyBackup=safety)
 except:
  stop()
  for target,previous in reversed(moved):
   failed=target.parent/('_failed_'+swapid);os.rename(target,failed);os.rename(previous,target)
  if swapped:
   sql("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='"+DB+"' AND pid<>pg_backend_pid();")
   sql('ALTER DATABASE '+DB+' RENAME TO '+staging+';');sql('ALTER DATABASE '+old+' RENAME TO '+DB+';')
  raise
 finally:start(names)
def job(action,bid=''):
 if not LOCK.acquire(False):raise ValueError('busy')
 def work():
  time.sleep(2)
  try:
   status(status='running',action=action,phase='starting',error='',id=bid)
   if action=='create':status(id=backup())
   elif action=='validate':status(id=prepare(bid))
   elif action=='restore':restore(bid)
   status(status='done')
  except Exception as e:
   # No command stderr or credentials are returned to the browser.
   status(status='failed',error=str(e) if isinstance(e,ValueError) else 'operation_failed')
  finally:LOCK.release()
 status(status='running',action=action,phase='queued',error='',id=bid)
 threading.Thread(target=work,daemon=False).start()
class Handler(http.server.BaseHTTPRequestHandler):
 def setup(self):
  super().setup();self.connection.settimeout(300)
 def log_message(self,*a):pass
 def reply(self,obj,code=200):
  raw=json.dumps(obj).encode();self.send_response(code);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
 def do_POST(self):
  if not KEY or not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+KEY.decode()):return self.reply({'error':'forbidden'},403)
  from urllib.parse import urlparse,parse_qs
  u=urlparse(self.path);q=parse_qs(u.query);bid=q.get('id',[''])[0]
  import re
  if bid and not re.fullmatch(r'[0-9TZ-]+[a-f0-9]{8}|upload-[a-f0-9]{32}',bid):return self.reply({'error':'invalid_id'},400)
  try:
   if u.path=='/status':return self.reply({'job':STATE,'backups':[json.loads(p.read_text()) for p in sorted(ROOT.glob('*.json'),reverse=True) if p.name not in ['status.json'] and not p.name.endswith('.validated.json')]})
   if u.path=='/download':
    p=ROOT/(bid+'.zip')
    if not bid or not p.exists():return self.reply({'error':'not_found'},404)
    self.send_response(200);self.send_header('Content-Type','application/zip');self.send_header('Content-Length',str(p.stat().st_size));self.end_headers()
    with p.open('rb') as f:shutil.copyfileobj(f,self.wfile)
    return
   if u.path=='/upload':
    if not LOCK.acquire(False):return self.reply({'error':'busy'},409)
    try:
     size=int(self.headers.get('Content-Length','0'))
     if size<=0 or size>LIMIT:raise ValueError('upload_limit')
     if shutil.disk_usage(ROOT).free<size*3:raise ValueError('insufficient_disk_space')
     bid='upload-'+uuid.uuid4().hex;p=ROOT/(bid+'.partial')
     with p.open('wb') as f:
      left=size
      while left:
       b=self.rfile.read(min(left,1024**2))
       if not b:raise ValueError('upload_incomplete')
       f.write(b);left-=len(b)
     os.replace(p,ROOT/(bid+'.zip'))
     (ROOT/(bid+'.json')).write_text(json.dumps({'id':bid,'created':time.time(),'bytes':size,'sha256':digest(ROOT/(bid+'.zip'))}))
     return self.reply({'id':bid})
    finally:LOCK.release()
   if u.path not in ['/create','/validate','/restore']:return self.reply({'error':'not_found'},404)
   if u.path!='/create' and not bid:raise ValueError('invalid_id')
   if u.path=='/restore' and self.headers.get('X-Confirm')!='RESTORE':raise ValueError('confirmation_required')
   job(u.path[1:],bid);return self.reply({'ok':True},202)
  except (ValueError,FileNotFoundError,zipfile.BadZipFile) as e:return self.reply({'error':str(e) if isinstance(e,ValueError) else 'invalid_backup'},400)
class Server(socketserver.ThreadingMixIn,socketserver.UnixStreamServer):daemon_threads=True
if __name__=='__main__':
 os.umask(0o077);ROOT.mkdir(parents=True,exist_ok=True);identity()
 if not KEY:raise RuntimeError('missing_control_key')
 pathlib.Path(SOCKET).parent.mkdir(parents=True,exist_ok=True)
 os.chmod(pathlib.Path(SOCKET).parent,0o755)
 pathlib.Path(SOCKET).unlink(missing_ok=True)
 with Server(SOCKET,Handler) as server:
  os.chown(SOCKET,1000,1000);os.chmod(SOCKET,0o600);server.serve_forever()
