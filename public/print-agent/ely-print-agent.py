#!/usr/bin/env python3
"""ELY print connector v2. CUPS, trusted HTTPS and a durable acknowledgement journal."""
import argparse, contextlib, datetime, fcntl, html, json, logging, logging.handlers, os, pathlib, sqlite3, subprocess, time, urllib.request, urllib.parse, uuid
VERSION='2.0.0'
def request(config,body):
    origin=urllib.parse.urlsplit(config['url'])
    if origin.username or origin.password or origin.query or origin.fragment or origin.path not in ('','/') or (origin.scheme!='https' and not(origin.scheme=='http' and origin.hostname in ('localhost','127.0.0.1','::1'))): raise ValueError('Trusted HTTPS origin required')
    req=urllib.request.Request(config['url'].rstrip('/')+'/api/public/print-agent',json.dumps(body).encode(),{'Content-Type':'application/json','Authorization':'Bearer '+config.get('key','')},method='POST')
    with urllib.request.urlopen(req,timeout=15) as response: return json.load(response)
def printers():
    result=subprocess.run(['lpstat','-p'],capture_output=True,text=True,timeout=10,env={**os.environ,'LC_ALL':'C'})
    if result.returncode: return [],[]
    states=[{'name':line.split()[1],'state':line[:300]} for line in result.stdout.splitlines() if line.startswith('printer ') and len(line.split())>2]
    return [p['name'] for p in states],states

def render_pdf(job,path,fonts):
    from weasyprint import HTML
    try:
        from weasyprint import default_url_fetcher
    except ImportError:
        from weasyprint.urls import URLFetcher
        default_url_fetcher=URLFetcher()
    fonts=pathlib.Path(fonts).resolve()
    def fetch(url,*args,**kwargs):
        u=urllib.parse.urlsplit(url);p=pathlib.Path(urllib.request.url2pathname(u.path)).resolve()
        if u.scheme!='file' or p.parent!=fonts or p.name not in ('IRANSansX-Regular.ttf','IRANSansX-Bold.ttf'): raise ValueError('External resources forbidden')
        return default_url_fetcher(url,*args,**kwargs)
    width={'58':58,'80':80,'A4':210}[job['paper']]
    rtl=job.get('direction')=='rtl'
    blocks=[]
    for b in job.get('blocks',[]):
        kind=b['t'];a=html.escape(str(b.get('a','')));v=html.escape(str(b.get('b','')));q=html.escape(str(b.get('c','')))
        if kind in ('rule','dash'): blocks.append('<hr class="'+kind+'">')
        elif kind=='item': blocks.append(f'<div class="row item"><span class="qty">{q}</span><span class="name">{a}</span><span class="price">{v}</span></div>')
        elif kind in ('kv','total'): blocks.append(f'<div class="row {kind}"><span>{a}</span><span>{v}</span></div>')
        else: blocks.append(f'<div class="{kind}">{a}</div>')
    size=11 if job['paper']=='A4' else 8 if width==58 else 10
    font_regular=(fonts/'IRANSansX-Regular.ttf').as_uri();font_bold=(fonts/'IRANSansX-Bold.ttf').as_uri()
    css=f'''@font-face{{font-family:ELY;src:url("{font_regular}")}}@font-face{{font-family:ELY;font-weight:700;src:url("{font_bold}")}}
    @page{{size:{width}mm HEIGHT;margin:3mm}}*{{box-sizing:border-box}}body{{font-family:ELY;font-size:{size}pt;margin:0;direction:{'rtl' if rtl else 'ltr'}}}
    #receipt{{width:100%}}.row{{display:flex;justify-content:space-between;gap:2mm;margin:2mm 0;break-inside:avoid}}.row>span{{overflow-wrap:anywhere;min-width:0}}.kv>span,.total>span{{max-width:60%}}.qty{{width:12%}}.name{{width:58%}}.price{{width:30%;text-align:{'left' if rtl else 'right'}}}
    .title,.big{{font-weight:700;text-align:center;font-size:1.35em}}.banner{{background:black;color:white;text-align:center;padding:2mm;font-weight:700}}
    .sub,.small{{text-align:center;white-space:pre-wrap;overflow-wrap:anywhere;margin:1mm 0}}.sub,.total{{font-weight:700}}.small{{font-size:.9em}}hr{{border:0;border-top:1px solid black;margin:2mm 0}}hr.dash{{border-top-style:dashed}}
    '''
    content='<html><head><meta charset="utf-8"></head><body><div id="receipt">'+''.join(blocks)+'</div></body></html>'
    from weasyprint import CSS
    def build(height):return HTML(string=content,url_fetcher=fetch).render(stylesheets=[CSS(string=css.replace('HEIGHT',height),url_fetcher=fetch)])
    if job['paper']=='A4': doc=build('297mm')
    else:
        doc=build('2000mm')
        if len(doc.pages)==1:
            # Measure our own wrapper; no assumptions about character widths or RTL wrapping.
            box=next(b for b in doc.pages[0]._page_box.descendants() if getattr(b,'element',None) is not None and b.element.get('id')=='receipt')
            height=max(50,(box.height*25.4/96)+8)
            doc=build(f'{height:.2f}mm')
    doc.write_pdf(str(path))

class Connector:
    def __init__(self,directory,pdf_dir=None):
        self.root=pathlib.Path(directory);self.config=json.loads((self.root/'config.json').read_text(encoding='utf-8-sig'))
        self.pdf_dir=pathlib.Path(pdf_dir) if pdf_dir else None
        if self.pdf_dir:self.pdf_dir.mkdir(parents=True,exist_ok=True)
        self.db=sqlite3.connect(self.root/('journal-'+str(uuid.UUID(self.config['agentId']))+'.sqlite'));self.db.execute('PRAGMA synchronous=FULL');self.db.execute('CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,lease TEXT,status TEXT,error TEXT,spool TEXT,acked INTEGER DEFAULT 0)');self.db.commit()
        self.online=False;self.latency=None
    def flush(self):
        for id,lease,status,error,spool in self.db.execute('SELECT id,lease,status,error,spool FROM jobs WHERE acked=0').fetchall():
            request(self.config,{'action':'result','jobId':id,'leaseId':lease,'status':status,'error':error,'spoolId':spool})
            self.db.execute('UPDATE jobs SET acked=1 WHERE id=?',(id,));self.db.commit()
    def tick(self):
        self.flush()
        names,states=(['ELY PDF'],[{'name':'ELY PDF','state':'PDF test output; no physical printer'}]) if self.pdf_dir else printers()
        started=time.monotonic();response=request(self.config,{'action':'poll','protocol':2,'platform':'linux','version':VERSION,'printers':names,'states':states,'latencyMs':self.latency})
        self.latency=min(60000,int((time.monotonic()-started)*1000))
        if not self.online:logging.info('connected');self.online=True
        if response.get('probe'):request(self.config,{'action':'probe','id':response['probe']});logging.info('probe_ok')
        for job in response.get('jobs',[]):
            id=str(uuid.UUID(job['id']));lease=str(uuid.UUID(job['leaseId']))
            if self.db.execute('SELECT 1 FROM jobs WHERE id=?',(id,)).fetchone():
                self.db.execute('UPDATE jobs SET acked=0,lease=? WHERE id=?',(lease,id));self.db.commit();self.flush();continue
            self.db.execute('INSERT INTO jobs VALUES(?,?,?,?,?,0)',(id,lease,'uncertain','agent_interrupted_before_confirmation',''));self.db.commit()
            status='failed';error='printer_not_found';spool=''
            if job['printer'] in names:
                path=(self.pdf_dir or self.root)/(id+'.pdf')
                try:
                    render_pdf(job,path,self.root/'fonts')
                except Exception:
                    error='pdf_render_failed'
                else:
                    if self.pdf_dir:status='submitted';error='';spool='pdf-test-output'
                    else:
                        status='uncertain';error='spool_submission_uncertain'
                        try:
                            result=subprocess.run(['lp','-d',job['printer'],'-n',str(job['copies']),'-t','ELY-'+id,'--',str(path)],capture_output=True,text=True,timeout=30,env={**os.environ,'LC_ALL':'C'})
                            if result.returncode==0:status='submitted';error='';spool=result.stdout.strip()[:200]
                        except (OSError,subprocess.TimeoutExpired):pass
                        with contextlib.suppress(OSError):path.unlink()
            self.db.execute('UPDATE jobs SET status=?,error=?,spool=? WHERE id=?',(status,error,spool,id));self.db.commit();logging.info(status);self.flush()

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--directory',default='/var/lib/ely-print');parser.add_argument('--pdf-dir');parser.add_argument('--pair',action='store_true');parser.add_argument('--server');parser.add_argument('--once',action='store_true');args=parser.parse_args()
    root=pathlib.Path(args.directory);root.mkdir(parents=True,exist_ok=True);os.umask(0o077)
    if args.pair:
        import getpass
        config={'url':args.server.rstrip('/')};r=request(config,{'action':'pair','platform':'linux','code':getpass.getpass('One-time connection code: ').strip()});config.update(key=r['key'],agentId=r['agentId']);(root/'config.json').write_text(json.dumps(config));return
    lock=open(root/'agent.lock','w')
    try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:return
    logging.Formatter.converter=time.gmtime
    handler=logging.handlers.RotatingFileHandler(root/'agent.log',maxBytes=2000000,backupCount=2);handler.setFormatter(logging.Formatter('%(asctime)sZ %(message)s'));logging.basicConfig(level=logging.INFO,handlers=[handler])
    connector=Connector(root,args.pdf_dir)
    while True:
        try:connector.tick()
        except Exception:
            if connector.online:logging.info('disconnected');connector.online=False
            if args.once:raise
        if args.once:return
        time.sleep(3)
if __name__=='__main__':main()
