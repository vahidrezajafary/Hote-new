#!/usr/bin/env bash
set -Eeuo pipefail
if [[ $(id -u) -ne 0 ]]; then echo 'Run with sudo.'; exit 1; fi
source /etc/os-release
if [[ "$ID" != ubuntu ]]; then echo 'Only Ubuntu LTS is supported by this installer.'; exit 1; fi
ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
export HOTEL_ENV_FILE=${HOTEL_ENV_FILE:-/etc/hotel-concierge/runtime.env}
apt-get update
apt-get install -y ca-certificates curl python3 openssl
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker
if [[ ! -f "$HOTEL_ENV_FILE" ]]; then python3 "$ROOT/deploy/scripts/generate-runtime.py"; fi
set -a; source "$HOTEL_ENV_FILE"; set +a
cd "$ROOT/deploy"
DC=(docker compose --env-file "$HOTEL_ENV_FILE")
"${DC[@]}" config --quiet
"${DC[@]}" build app control secure-link
"${DC[@]}" up -d db
for i in {1..90}; do
  if "${DC[@]}" exec -T db pg_isready -U postgres -d postgres >/dev/null 2>&1; then break; fi
  if [[ $i == 90 ]]; then echo 'PostgreSQL initialization failed.'; exit 1; fi
  sleep 2
done

if [[ -f "$ROOT/deploy/import/manifest.json" ]]; then
  python3 "$ROOT/deploy/scripts/import-cloud.py"
  if ! grep -q '^HOTEL_DB=' "$HOTEL_ENV_FILE"; then printf '\nHOTEL_DB=hotel\n' >> "$HOTEL_ENV_FILE"; fi
  export HOTEL_DB=hotel
else
  export HOTEL_DB=${HOTEL_DB:-postgres}
fi

"${DC[@]}" up -d auth rest storage gateway control secure-link
for i in {1..90}; do
  if "${DC[@]}" exec -T db psql -U postgres -d "$HOTEL_DB" -Atc "SELECT to_regclass('auth.users') IS NOT NULL AND to_regclass('storage.objects') IS NOT NULL" 2>/dev/null | grep -qx t; then break; fi
  if [[ $i == 90 ]]; then echo 'Auth/Storage initialization failed.'; exit 1; fi
  sleep 2
done

"${DC[@]}" exec -T db psql -U postgres -d "$HOTEL_DB" -v ON_ERROR_STOP=1 -c "CREATE SCHEMA IF NOT EXISTS hotel_deploy; CREATE TABLE IF NOT EXISTS hotel_deploy.applied_migrations(name text PRIMARY KEY,sha256 text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now()); CREATE TABLE IF NOT EXISTS hotel_deploy.state(key text PRIMARY KEY,value text NOT NULL); DO \$\$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime') THEN CREATE PUBLICATION supabase_realtime; END IF; END \$\$;"
for file in "$ROOT"/drizzle/migrations/*.sql "$ROOT"/deploy/db/reception-desk.sql; do
  name=$(basename "$file"); sha=$(sha256sum "$file" | cut -d' ' -f1)
  prior=$("${DC[@]}" exec -T db psql -U postgres -d "$HOTEL_DB" -Atc "SELECT sha256 FROM hotel_deploy.applied_migrations WHERE name='$name'")
  if [[ -n "$prior" ]]; then [[ "$prior" == "$sha" ]] || { echo 'Migration checksum mismatch.'; exit 1; }; continue; fi
  { echo 'BEGIN;'; cat "$file"; printf "\nINSERT INTO hotel_deploy.applied_migrations(name,sha256) VALUES('%s','%s');\nCOMMIT;\n" "$name" "$sha"; } | "${DC[@]}" exec -T db psql -U postgres -d "$HOTEL_DB" -v ON_ERROR_STOP=1
done
"${DC[@]}" exec -T db psql -U postgres -d "$HOTEL_DB" -v ON_ERROR_STOP=1 -c "NOTIFY pgrst, 'reload schema';"
"${DC[@]}" up -d app
python3 "$ROOT/deploy/scripts/init-storage.py"

if [[ "$HOTEL_DB" == hotel ]]; then
  photos_done=$("${DC[@]}" exec -T db psql -U postgres -d hotel -Atc "SELECT coalesce((SELECT value FROM hotel_deploy.state WHERE key='photos_import_complete'),'no')")
  if [[ "$photos_done" != yes ]]; then
    "${DC[@]}" exec -T db psql -U postgres -d hotel -v ON_ERROR_STOP=1 -c "DELETE FROM storage.objects WHERE bucket_id='hotel-menu-images'"
    "${DC[@]}" exec -T app node /import/upload-storage.mjs
    expected=$(python3 -c "import json;print(json.load(open('$ROOT/deploy/import/manifest.json'))['counts']['storage_files'])")
    actual=$("${DC[@]}" exec -T db psql -U postgres -d hotel -Atc "SELECT count(*) FROM storage.objects WHERE bucket_id='hotel-menu-images'")
    [[ "$actual" == "$expected" ]] || { echo "Photo verification failed: expected $expected, got $actual"; exit 1; }
    "${DC[@]}" exec -T db psql -U postgres -d hotel -v ON_ERROR_STOP=1 -c "INSERT INTO hotel_deploy.state(key,value) VALUES('photos_import_complete','yes') ON CONFLICT(key) DO UPDATE SET value='yes'"
  fi
else
  python3 "$ROOT/deploy/scripts/create-admin.py"
fi

"${DC[@]}" exec -T app node --input-type=module -e "const r=await fetch('http://gateway:8081/');if(!r.ok)throw Error('Application health check failed');console.log('Application health check passed.');"
"${DC[@]}" ps
echo 'Installed. Public IP: port 80 status page. Secure setup: ssh -N -L 8080:127.0.0.1:8080 USER@SERVER_IP then open http://localhost:8080.'
if [[ "$HOTEL_DB" == hotel ]]; then echo 'Newer transferred accounts use your one-time temporary password. Enter the Gemini key again in administrator AI settings.'; fi
echo 'No firewall rules were changed. Open host/provider ports 80 and 443 before certificate issuance.'
