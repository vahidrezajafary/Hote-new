#!/usr/bin/env bash
# ELY Linux connector installer for Ubuntu/Debian with systemd and local CUPS queues.
set -Eeuo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run with sudo.'; exit 1; }
server=${1:?Usage: sudo bash install-linux.sh https://hotel.example.com}
python3 - "$server" <<'PY'
import sys,urllib.parse
u=urllib.parse.urlsplit(sys.argv[1])
if u.username or u.password or u.query or u.fragment or u.path not in ('','/') or (u.scheme!='https' and not(u.scheme=='http' and u.hostname in ('localhost','127.0.0.1','::1'))):raise SystemExit('Trusted HTTPS origin required')
PY
server=${server%/}
command -v apt-get >/dev/null || { echo 'Automatic install supports Ubuntu/Debian. See manual Linux requirements in ELY help.'; exit 1; }
apt-get update
apt-get install -y python3 cups-client weasyprint curl
id ely-print >/dev/null 2>&1 || useradd --system --home /var/lib/ely-print --shell /usr/sbin/nologin ely-print
install -d -m 755 /opt/ely-print /opt/ely-print/fonts
install -d -m 700 -o ely-print -g ely-print /var/lib/ely-print
stage=$(mktemp -d)
trap 'rm -f "$stage/agent.py"; rmdir "$stage"' EXIT
curl --fail --show-error --location "$server/print-agent/ely-print-agent.py" -o "$stage/agent.py"
python3 -c "import ast,pathlib;ast.parse(pathlib.Path('$stage/agent.py').read_text(encoding='utf-8-sig'))"
# py_compile stores a cache; do not leave it in staging.
install -m 755 "$stage/agent.py" /opt/ely-print/ely-print-agent.py
for weight in Regular Bold; do curl --fail --show-error --location "$server/fonts/IRANSansX-$weight.ttf" -o "/opt/ely-print/fonts/IRANSansX-$weight.ttf"; done
ln -sfn /opt/ely-print/fonts /var/lib/ely-print/fonts
systemctl stop ely-print 2>/dev/null || true
python3 /opt/ely-print/ely-print-agent.py --pair --server "$server" --directory /var/lib/ely-print
chown ely-print:ely-print /var/lib/ely-print/config.json
chmod 600 /var/lib/ely-print/config.json
cat > /etc/systemd/system/ely-print.service <<'UNIT'
[Unit]
Description=ELY outbound print connector
After=network-online.target cups.service
Wants=network-online.target
[Service]
User=ely-print
Group=ely-print
ExecStart=/usr/bin/python3 /opt/ely-print/ely-print-agent.py
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/ely-print
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now ely-print
printf '%s\n' 'Connected. Configure printers in CUPS, then return to ELY and test the connection.'
