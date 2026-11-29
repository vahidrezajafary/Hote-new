#!/usr/bin/env python3
"""ELY portable deployments. Standard-library only; never rebuild on the target host."""
import argparse, base64, contextlib, datetime, fcntl, hashlib, hmac, json, os
from pathlib import Path
import re, secrets, shutil, subprocess, sys, tarfile, tempfile, time

VOLUMES=['storage-data','caddydata','caddyconfig','controlstate','securelinkstate']
PAUSE=['app','auth','rest','storage','gateway','control','secure-link']
ROOT=Path('/opt/ely/instances')

def run(args, data=None, output=None, env=None):
 p=subprocess.run([str(x) for x in args],input=data,stdout=output or subprocess.PIPE,stderr=subprocess.PIPE,env=env)
 if p.returncode:
  detail=p.stderr.decode(errors='replace')[-1600:]
  for key,value in (env or {}).items():
   if value and re.search('PASSWORD|SECRET|KEY|TOKEN',key,re.I):detail=detail.replace(value,'[redacted]')
  raise RuntimeError('Command failed: '+' '.join(str(x) for x in args[:3])+': '+detail)
 return p.stdout
def digest(p):
 h=hashlib.sha256()
 with Path(p).open('rb') as f:
  for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
 return h.hexdigest()
def literal(v):return "'"+str(v).replace("'","''")+"'"
def write_private(p,text):
 fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
 with os.fdopen(fd,'w') as f:f.write(text)
 os.chmod(p,0o600)
def read_env(p):
 return dict(x.split('=',1) for x in Path(p).read_text().splitlines() if '=' in x and not x.startswith('#'))
def unpack(archive,dest):
 with tarfile.open(archive) as t:
  for m in t.getmembers():
   if m.name.startswith('/') or '..' in Path(m.name).parts or not (m.isfile() or m.isdir()):raise RuntimeError('Unsafe archive member')
  t.extractall(dest,filter='data')
def verify_bundle(p):
 m=json.loads((p/'manifest.json').read_text())
 for name,sha in m['files'].items():
  if Path(name).is_absolute() or '..' in Path(name).parts or digest(p/name)!=sha:raise RuntimeError('Bundle checksum mismatch: '+name)
 return m
def migration_body(raw):
 # Repository migrations use at most one outer transaction, on dedicated lines.
 # Remove only those wrappers; the caller commits schema changes and ledger together.
 text=raw.decode('utf-8-sig')
 for keyword in ['BEGIN','COMMIT']:
  count=len(re.findall(r'^'+keyword+r';\s*$',text,re.M))
  if count>1:raise RuntimeError('Migration requires transaction review')
  text=re.sub(r'^'+keyword+r';[ \t]*\r?$', '', text, flags=re.M)
 return text
def runtime_keys():
 secret=secrets.token_urlsafe(48)
 def enc(v):return base64.urlsafe_b64encode(json.dumps(v,separators=(',',':')).encode()).rstrip(b'=').decode()
 def jwt(role):
  msg=enc({'alg':'HS256','typ':'JWT'})+'.'+enc({'role':role,'iss':'supabase','iat':int(time.time()),'exp':int(time.time())+315360000})
  return msg+'.'+base64.urlsafe_b64encode(hmac.new(secret.encode(),msg.encode(),hashlib.sha256).digest()).rstrip(b'=').decode()
 pw=secrets.token_hex(32)
 return dict(POSTGRES_PASSWORD=pw,PGPASSWORD=pw,JWT_SECRET=secret,ANON_KEY=jwt('anon'),SERVICE_ROLE_KEY=jwt('service_role'),AI_SETTINGS_ENCRYPTION_KEY=secrets.token_hex(32),HOTEL_CONTROL_KEY=secrets.token_hex(32),HOTEL_DB='postgres')

class Instance:
 def __init__(self,name):
  if not re.fullmatch('[a-z][a-z0-9_-]{0,30}',name):raise RuntimeError('Invalid installation name')
  self.name=name;self.project='ely_'+name;self.path=ROOT/name
  self.release=None;self.settings={}
  if (self.path/'instance.json').exists():
   self.settings=json.loads((self.path/'instance.json').read_text());self.release=Path(self.settings['release'])
 def env(self):
  e=os.environ.copy();e.update(read_env(self.path/'runtime.env'));e.update(HOTEL_ENV_FILE=str(self.path/'runtime.env'),COMPOSE_PROJECT_NAME=self.project,COMPOSE_FILE=str(self.path/'compose.json'))
  return e
 def dc(self,*args,data=None,output=None):return run(['docker','compose',*args],data,output,self.env())
 def sql(self,q,db=None):return self.dc('exec','-T','db','psql','-U','supabase_admin','-d',db or self.env()['HOTEL_DB'],'-At','-v','ON_ERROR_STOP=1',data=q.encode()).decode().strip()
 def volume(self,key):
  names=run(['docker','volume','ls','-q','--filter','label=com.docker.compose.project='+self.project,'--filter','label=com.docker.compose.volume='+key]).decode().splitlines()
  if len(names)!=1:raise RuntimeError('Expected one named volume: '+key)
  return names[0]
 def render(self,release):
  c=json.loads((release/'compose.json').read_text());c.pop('name',None)
  for s in c['services'].values():
   s.pop('build',None)
   s['logging']={'driver':'json-file','options':{'max-size':'10m','max-file':'3'}}
   s['volumes']=[str(release/v.split(':')[0][2:])+':'+':'.join(v.split(':')[1:]) if isinstance(v,str) and v.startswith('./') else v for v in s.get('volumes',[])]
  c['services']['app']['volumes']=[]
  c['services']['gateway']['ports']=[f"{self.settings['http']}:{80}",f"{self.settings['https']}:{443}",f"{self.settings['https']}:{443}/udp",f"127.0.0.1:{self.settings['local']}:8081"]
  origin=self.settings.get('origin') or f"http://localhost:{self.settings['local']}"
  c['services']['auth']['environment'].update(GOTRUE_SITE_URL=origin,API_EXTERNAL_URL=origin+'/supabase',GOTRUE_URI_ALLOW_LIST=origin)
  c['services']['storage']['environment']['STORAGE_PUBLIC_URL']=origin+'/supabase'
  c['services']['app']['healthcheck']={'test':['CMD','node','-e',"fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"],'interval':'30s','timeout':'5s','start_period':'30s','retries':3}
  write_private(self.path/'compose.json',json.dumps(c,indent=2))
 def record(self,release):
  self.release=release;self.settings['release']=str(release);write_private(self.path/'instance.json',json.dumps(self.settings,indent=2))
 def wait_db(self):
  for _ in range(90):
   try:
    # The image starts a socket-only temporary server during first initialization.
    # TCP becomes available only after its initialization scripts have completed.
    self.dc('exec','-T','db','psql','-h','127.0.0.1','-U','postgres','-d','postgres','-Atc','SELECT 1');return
   except RuntimeError:time.sleep(1)
  raise RuntimeError('Database not ready')
 def migrate(self,release):
  self.sql("CREATE SCHEMA IF NOT EXISTS hotel_deploy; CREATE TABLE IF NOT EXISTS hotel_deploy.applied_migrations(name text PRIMARY KEY,sha256 text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now()); DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN CREATE PUBLICATION supabase_realtime; END IF; END $$;")
  for p in sorted((release/'migrations').glob('*.sql')):
   sha=digest(p);prior=self.sql('SELECT sha256 FROM hotel_deploy.applied_migrations WHERE name='+literal(p.name))
   if prior:
    if prior!=sha:raise RuntimeError('Previously applied migration changed: '+p.name)
    continue
   self.sql('BEGIN;\n'+migration_body(p.read_bytes())+'\nINSERT INTO hotel_deploy.applied_migrations(name,sha256) VALUES('+literal(p.name)+','+literal(sha)+');\nCOMMIT;')
  self.sql("NOTIFY pgrst,'reload schema';")
 def health(self):
  # Exercise private gateway, database, Auth and the public runtime key endpoint.
  script="""const paths=['http://gateway:8081/login','http://gateway:8081/api/public/auth-config','http://auth:9999/health'];for(const p of paths){const r=await fetch(p);if(!r.ok)process.exit(1)}const r=await fetch('http://rest:3000/hotel_installation_state?select=id',{headers:{Authorization:'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY}});if(!r.ok||(await r.json()).length!==1)process.exit(1);console.log('Application, Auth, database and runtime configuration ready');"""
  for _ in range(60):
   try:return self.dc('exec','-T','app','node','--input-type=module','-e',script).decode().strip()
   except RuntimeError:time.sleep(1)
  raise RuntimeError('Application health check failed')
 def counts(self):
  return json.loads(self.sql("SELECT jsonb_build_object('profiles',(SELECT count(*) FROM profiles),'orders',(SELECT count(*) FROM tickets),'payments',(SELECT count(*) FROM hotel_payments),'rooms',(SELECT count(*) FROM hotel_rooms),'stays',(SELECT count(*) FROM hotel_stays),'menu',(SELECT jsonb_array_length(data->'menu') FROM app_config WHERE id='main'),'photos',(SELECT count(*) FROM storage.objects),'main_hash',(SELECT md5(data::text) FROM app_config WHERE id='main'));"))
 def restore_database(self,dump):
  temp=self.dc('exec','-T','db','mktemp','-d','/tmp/ely-restore.XXXXXXXX').decode().strip()
  if not re.fullmatch('/tmp/ely-restore\\.[A-Za-z0-9]+',temp):raise RuntimeError('Invalid database temporary directory')
  files=[temp+'/'+n for n in ['database.dump','base.list','events.list']]
  try:
   self.dc('cp',str(dump),'db:'+files[0])
   toc=self.dc('exec','-T','db','pg_restore','--list',files[0]).decode().splitlines()
   events=[line for line in toc if ' EVENT TRIGGER ' in line]
   base=[line for line in toc if ' EVENT TRIGGER ' not in line]
   for path,lines in [(files[1],base),(files[2],events)]:
    self.dc('exec','-T','db','sh','-c','umask 077; cat > '+path,data=('\n'.join(lines)+'\n').encode())
   self.dc('exec','-T','db','pg_restore','-U','supabase_admin','-d','hotel','--single-transaction','--exit-on-error','--use-list='+files[1],files[0])
   # Legacy installations have postgres-owned event-trigger functions. PostgreSQL
   # requires creation as that original owner, not as a superuser executing a
   # non-superuser-owned function. Restore only these entries under their owners;
   # no role escalation, ownership rewrite or event-trigger omission is needed.
   if events:self.dc('exec','-T','db','pg_restore','-U','supabase_admin','-d','hotel','--single-transaction','--exit-on-error','--use-set-session-authorization','--use-list='+files[2],files[0])
  except Exception as e:
   write_private(self.path/'restore-error.log',str(e))
   raise RuntimeError('Database restore failed; private diagnostic saved in the instance directory, source untouched') from None
  finally:
   self.dc('exec','-T','db','rm','-f',*files)
   self.dc('exec','-T','db','rmdir',temp)

def load_release(path):
 p=Path(path).resolve();m=verify_bundle(p)
 if m['kind']!='ely-release' or m['architecture']!='amd64':raise RuntimeError('Unsupported release')
 if os.uname().machine!='x86_64':raise RuntimeError('This release requires x86-64')
 loaded=True
 for image,expected in m['image_ids'].items():
  try:loaded=loaded and run(['docker','image','inspect','--format','{{.Id}}',image]).decode().strip()==expected
  except RuntimeError:loaded=False
 if not loaded:run(['docker','load','-i',p/'images.tar.gz'])
 for image,expected in m['image_ids'].items():
  actual=run(['docker','image','inspect','--format','{{.Id}}',image]).decode().strip()
  if actual!=expected:raise RuntimeError('Release image mismatch')
 return p,m

def backup(i,destination):
 target=Path(destination).resolve()
 if target.exists():raise RuntimeError('Backup destination already exists')
 target.parent.mkdir(parents=True,exist_ok=True)
 running=i.dc('ps','--status','running','--services').decode().splitlines()
 paused=[s for s in PAUSE if s in running]
 with tempfile.TemporaryDirectory(prefix='ely-backup-') as temp:
  p=Path(temp);os.chmod(p,0o700)
  try:
   if paused:i.dc('stop',*paused)
   counts=i.counts();shutil.copy2(i.path/'runtime.env',p/'runtime.env')
   if (i.path/'owner-login.txt').exists():shutil.copy2(i.path/'owner-login.txt',p/'owner-login.txt')
   with (p/'database.dump').open('wb') as f:i.dc('exec','-T','db','pg_dump','-U','supabase_admin','-d',i.env()['HOTEL_DB'],'-Fc',output=f)
   for key in VOLUMES:
    # The logical database dump replaces pgdata; application state volumes travel separately.
    volume=i.volume(key)
    with (p/(key+'.tar')).open('wb') as f:
     run(['docker','run','--rm','--network','none','--entrypoint','tar','-v',volume+':/data:ro','caddy:2.11.9','-C','/data','-cf','-','.'],output=f)
  finally:
   if paused:i.dc('start',*paused)
  manifest={'kind':'ely-backup','release':json.loads((i.release/'manifest.json').read_text())['version'],'created_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'counts':counts,'files':{f.name:digest(f) for f in p.iterdir() if f.is_file()}}
  (p/'manifest.json').write_text(json.dumps(manifest))
  fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
  with os.fdopen(fd,'wb') as out,tarfile.open(fileobj=out,mode='w:gz') as t:
   for f in p.iterdir():t.add(f,arcname=f.name)
  print('Private backup created:',target)

def initialize(i,release,a,restore=None):
 if i.path.exists():raise RuntimeError('Installation directory exists; use update, never overwrite it')
 i.path.mkdir(parents=True,mode=0o700)
 i.settings={'http':a.http_port,'https':a.https_port,'local':a.local_port,'origin':a.origin}
 if restore:
  shutil.copy2(restore/'runtime.env',i.path/'runtime.env');os.chmod(i.path/'runtime.env',0o600)
  values=read_env(i.path/'runtime.env');values['HOTEL_DB']='hotel'
 else:values=runtime_keys()
 write_private(i.path/'runtime.env',''.join(k+'='+v+'\n' for k,v in values.items()))
 i.render(release);i.record(release)
 try:
  i.dc('up','-d','--no-build','db');i.wait_db()
  if restore:
   i.sql('CREATE DATABASE hotel TEMPLATE template0',db='postgres')
   # Preserve original schema ownership and ACLs; destination provides the same Supabase roles.
   i.restore_database(restore/'database.dump')
   i.dc('create','--no-build',*PAUSE)
   for key in VOLUMES:
    with (restore/(key+'.tar')).open('rb') as source:
     p=subprocess.run(['docker','run','--rm','-i','--network','none','--entrypoint','tar','-v',i.volume(key)+':/data','caddy:2.11.9','-C','/data','-xf','-'],stdin=source,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
     if p.returncode:raise RuntimeError('State volume restore failed')
   if (restore/'owner-login.txt').exists():shutil.copy2(restore/'owner-login.txt',i.path/'owner-login.txt')
   expected=json.loads((restore/'manifest.json').read_text())['counts']
   if i.counts()!=expected:raise RuntimeError('Restored data verification failed')
   i.migrate(release)
  else:
   i.dc('up','-d','--no-build','auth','rest','storage','gateway','control','secure-link')
   for _ in range(90):
    if i.sql("SELECT to_regclass('auth.users') IS NOT NULL AND to_regclass('storage.objects') IS NOT NULL")=='t':break
    time.sleep(1)
   else:raise RuntimeError('Auth or storage schema initialization failed')
   i.migrate(release)
   starter=json.loads((release/'starter.json').read_text())
   i.sql('INSERT INTO app_config(id,data) VALUES(\'main\','+literal(json.dumps(starter))+"::jsonb) ON CONFLICT DO NOTHING;")
  i.dc('up','-d','--no-build');print(i.health())
  if not restore:
   provision(i,a)
   # Same private bucket API as the existing deployment; independent of laptop state.
   run(['python3',release/'scripts/init-storage.py'],env=i.env())
  write_private(i.path/'ready.json',json.dumps({'ready':True,'version':json.loads((release/'manifest.json').read_text())['version']}))
  print('Installation ready:',i.name,'local port',i.settings['local'],'; complete /super-admin')
 except Exception:
  print('Installation incomplete. Data was preserved at',i.path,file=sys.stderr);raise

def provision(i,a):
 user=a.admin_user
 if not re.fullmatch('[a-z0-9_.-]{3,50}',user):raise RuntimeError('Invalid administrator username')
 password=sys.stdin.readline().rstrip('\r\n') if a.password_stdin else secrets.token_urlsafe(18)
 if not 8<=len(password)<=128:raise RuntimeError('Administrator password must contain 8-128 characters')
 script="""let b='';for await(const c of process.stdin)b+=c;const r=await fetch('http://auth:9999/admin/users',{method:'POST',headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:b});if(!r.ok)process.exit(1);const d=await r.json();console.log(d.id??d.user?.id);"""
 uid=i.dc('exec','-T','app','node','--input-type=module','-e',script,data=json.dumps({'email':user+'@accounts.hotel.internal','password':password,'email_confirm':True}).encode()).decode().strip()
 if not re.fullmatch('[a-f0-9-]{36}',uid):raise RuntimeError('Administrator provisioning failed')
 i.sql("BEGIN; INSERT INTO profiles(id,username,display_name,language,must_change_password) VALUES("+literal(uid)+','+literal(user)+",'مدیر نصب','fa',false); INSERT INTO user_roles(user_id,role) VALUES("+literal(uid)+",'admin'); INSERT INTO app_config(id,data) VALUES('installation_acl',jsonb_build_object('userIds',jsonb_build_array("+literal(uid)+"))); COMMIT;")
 write_private(i.path/'owner-login.txt','Username: '+user+'\nPassword: '+password+'\n')
 print('Private initial administrator credentials:',i.path/'owner-login.txt')

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('command',choices=['install','restore','backup','update','status','start','stop'])
 parser.add_argument('--name',default='hotel');parser.add_argument('--release',default=str(Path(__file__).resolve().parent));parser.add_argument('--backup')
 parser.add_argument('--http-port',type=int,default=80);parser.add_argument('--https-port',type=int,default=443);parser.add_argument('--local-port',type=int,default=8080)
 parser.add_argument('--origin',default='');parser.add_argument('--admin-user',default='admin');parser.add_argument('--password-stdin',action='store_true')
 a=parser.parse_args()
 if os.geteuid()!=0:raise RuntimeError('Run with sudo')
 os.umask(0o077);ROOT.mkdir(parents=True,exist_ok=True)
 with (ROOT/'.operations.lock').open('a') as lock:
  fcntl.flock(lock,fcntl.LOCK_EX)
  i=Instance(a.name)
  if a.command in ['install','restore','update']:
   if not a.release:raise RuntimeError('--release is required')
   release,manifest=load_release(a.release)
  if a.command=='install':initialize(i,release,a)
  elif a.command=='restore':
   if not a.backup:raise RuntimeError('--backup is required')
   with tempfile.TemporaryDirectory(prefix='ely-restore-') as temp:
    p=Path(temp);unpack(a.backup,p);b=verify_bundle(p)
    if b['kind']!='ely-backup' or b['release']!=manifest['version']:raise RuntimeError('Restore using the exact backup release first, then update')
    initialize(i,release,a,restore=p)
  else:
   if not i.release:raise RuntimeError('Unknown installation')
   if a.command=='backup':
    if not a.backup:raise RuntimeError('--backup is required')
    backup(i,a.backup)
   elif a.command=='update':
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
    backup(i,i.path/'backups'/('before-update-'+stamp+'.tar.gz'))
    old=i.release;i.dc('stop',*PAUSE)
    try:
     i.migrate(release);i.render(release);i.dc('up','-d','--no-build');print(i.health());i.record(release)
    except Exception:
     # App rollback only: never overwrite new customer orders with an old database dump.
     i.render(old);i.dc('up','-d','--no-build');print('Previous application restored; inspect migration compatibility before retrying.',file=sys.stderr);raise
   elif a.command=='status':print(i.health());print(json.dumps(i.counts()))
   elif a.command=='start':i.dc('up','-d','--no-build');print(i.health())
   elif a.command=='stop':i.dc('stop')

if __name__=='__main__':
 try:main()
 except Exception as e:print(str(e),file=sys.stderr);sys.exit(1)
