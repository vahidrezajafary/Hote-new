#!/usr/bin/env bash
set -euo pipefail
release=2026.11.30.4
update=/opt/ely/updates/number-controls-20261130
instance=/opt/ely/instances/main
cd "$update"
test -s .output/server/index.mjs
test -s migrations/0032_guest_identity.sql
current=$(python3 -c 'import json;print(json.load(open("/opt/ely/instances/main/compose.json"))["services"]["app"]["image"])')
test "$current" = ely/app:2026.11.30.3
mkdir -p /opt/ely/backups
backup=/opt/ely/backups/before-number-controls-20261130-$(date -u +%H%M%S).dump
docker exec ely_main-db-1 pg_dump -U supabase_admin -d hotel -Fc > "$backup"
test -s "$backup"
chmod 600 "$backup"
cp -a "$instance/compose.json" "$instance/compose.before-number-controls-20261130.json"
cat > Dockerfile <<'EOF'
FROM ely/app:2026.11.30.3
USER root
RUN rm -rf /app/.output
COPY --chown=node:node .output /app/.output
COPY --chown=node:node VERSION /app/VERSION
LABEL org.opencontainers.image.version="2026.11.30.4"
USER node
EOF
docker build -t "ely/app:$release" .
python3 - <<'PY'
import hashlib,subprocess,pathlib
p=pathlib.Path('migrations/0032_guest_identity.sql');sha=hashlib.sha256(p.read_bytes()).hexdigest()
def sql(q):
 return subprocess.run(['docker','exec','-i','ely_main-db-1','psql','-U','supabase_admin','-d','hotel','-At','-v','ON_ERROR_STOP=1'],input=q,text=True,check=True,capture_output=True).stdout.strip()
old=sql("SELECT sha256 FROM hotel_deploy.applied_migrations WHERE name='0032_guest_identity.sql'")
if old and old!=sha:raise RuntimeError('Migration checksum mismatch')
if not old:
 body=p.read_text().replace('BEGIN;','',1).rsplit('COMMIT;',1)[0]
 sql("BEGIN;\n"+body+"\nINSERT INTO hotel_deploy.applied_migrations(name,sha256) VALUES ('0032_guest_identity.sql','"+sha+"');\nCOMMIT;")
print('Database migration verified; backup retained.')
PY
python3 - <<'PY'
import json
p='/opt/ely/instances/main/compose.json';c=json.load(open(p));c['services']['app']['image']='ely/app:2026.11.30.4'
with open(p,'w') as f:json.dump(c,f,indent=2)
PY
restart() { HOTEL_ENV_FILE="$instance/runtime.env" docker compose --env-file "$instance/runtime.env" -p ely_main -f "$instance/compose.json" up -d --no-deps --pull never app; }
if restart; then
 for n in $(seq 1 20); do
  if curl -fsS --max-time 5 http://127.0.0.1:8080/login >/dev/null && curl -fsS --max-time 5 http://127.0.0.1:8080/ >/dev/null; then
   echo "DEPLOYED $release; previous image and pre-migration backup retained."
   exit 0
  fi
  sleep 2
 done
fi
cp -a "$instance/compose.before-number-controls-20261130.json" "$instance/compose.json"
restart
echo 'Application health failed; reverted image. Additive billing history retained.' >&2
exit 1
