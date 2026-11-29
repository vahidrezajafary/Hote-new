import getpass,json,os,re,subprocess
from pathlib import Path
settings=dict(line.split('=',1) for line in Path(os.environ['HOTEL_ENV_FILE']).read_text().splitlines() if '=' in line)
def sql(query): return subprocess.run(['docker','compose','exec','-T','db','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-Atc',query],check=True,capture_output=True,text=True).stdout.strip()
if sql("SELECT count(*) FROM public.user_roles WHERE role='admin'")!='0':
    print('Existing administrator preserved.'); raise SystemExit(0)
username=input('Username: ').strip().lower()
if not re.fullmatch(r'[a-z0-9_.-]{3,50}',username): raise SystemExit('Invalid username')
name=input('Display name: ').strip()
if not name or len(name)>100: raise SystemExit('Invalid display name')
password=getpass.getpass('Password (hidden): ')
if len(password)<6 or len(password)>128 or password!=getpass.getpass('Repeat password: '): raise SystemExit('Password mismatch or length invalid')
# The public/tunnel gateway intentionally blocks admin Auth endpoints; use private container network instead.
script="const r=await fetch('http://gateway:8080/auth/v1/admin/users',{method:'POST',headers:{'apikey':process.env.SUPABASE_SERVICE_ROLE_KEY,'Authorization':'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:await (async()=>{let b='';for await(const c of process.stdin)b+=c;return b;})()});if(!r.ok)process.exit(1);console.log(JSON.stringify(await r.json()));"
r=subprocess.run(['docker','compose','exec','-T','app','node','--input-type=module','-e',script],input=json.dumps({'email':username+'@accounts.hotel.internal','password':password,'email_confirm':True}),text=True,capture_output=True,check=True)
user=json.loads(r.stdout);uid=user.get('id',user.get('user',{}).get('id'))
if not uid or not re.fullmatch(r'[a-f0-9-]{36}',uid): raise SystemExit('Account creation failed')
def quote(s): return "'"+s.replace("'","''")+"'"
try:
    sql("BEGIN; SELECT pg_advisory_xact_lock(9264101); DO $$ BEGIN IF EXISTS(SELECT 1 FROM public.user_roles WHERE role='admin') THEN RAISE EXCEPTION 'Owner exists'; END IF; END $$; INSERT INTO public.profiles(id,username,display_name,language,must_change_password) VALUES("+quote(uid)+','+quote(username)+','+quote(name)+",'fa',false); INSERT INTO public.user_roles(user_id,role) VALUES("+quote(uid)+",'admin'); INSERT INTO public.hotel_audit(actor_id,action,entity_id) VALUES("+quote(uid)+",'owner_provisioned',"+quote(uid)+"); INSERT INTO public.app_config(id,data) VALUES('installation_acl',jsonb_build_object('userIds',jsonb_build_array("+quote(uid)+"))) ON CONFLICT(id) DO NOTHING; COMMIT;")
except Exception:
    cleanup="await fetch('http://gateway:8080/auth/v1/admin/users/'+process.argv[1],{method:'DELETE',headers:{'apikey':process.env.SUPABASE_SERVICE_ROLE_KEY,'Authorization':'Bearer '+process.env.SUPABASE_SERVICE_ROLE_KEY}});"
    subprocess.run(['docker','compose','exec','-T','app','node','--input-type=module','-e',cleanup,uid],capture_output=True)
    raise SystemExit('Owner provisioning failed; account cleanup requested.')
print('Installation administrator created. Open /super-admin to complete setup before opening the application. Password was not logged.')
