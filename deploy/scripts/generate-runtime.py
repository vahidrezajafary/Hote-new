import base64,hashlib,hmac,json,os,secrets,time
from pathlib import Path
p=Path(os.environ.get('HOTEL_ENV_FILE','/etc/hotel-concierge/runtime.env'))
if p.exists():
    raise SystemExit('Existing keys preserved; refusing to overwrite.')
p.parent.mkdir(parents=True,exist_ok=True)
secret=secrets.token_urlsafe(48)
def encode(x): return base64.urlsafe_b64encode(json.dumps(x,separators=(',',':')).encode()).rstrip(b'=').decode()
def jwt(role):
    msg=encode({'alg':'HS256','typ':'JWT'})+'.'+encode({'role':role,'iss':'supabase','iat':int(time.time()),'exp':int(time.time())+10*365*86400})
    return msg+'.'+base64.urlsafe_b64encode(hmac.new(secret.encode(),msg.encode(),hashlib.sha256).digest()).rstrip(b'=').decode()
password=secrets.token_hex(32)
values={'POSTGRES_PASSWORD':password,'PGPASSWORD':password,'JWT_SECRET':secret,'ANON_KEY':jwt('anon'),'SERVICE_ROLE_KEY':jwt('service_role'),'AI_SETTINGS_ENCRYPTION_KEY':secrets.token_hex(32),'HOTEL_CONTROL_KEY':secrets.token_hex(32)}
fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'w') as f: f.write(''.join(k+'='+v+'\n' for k,v in values.items()))
print('Private configuration created; no keys displayed.')
