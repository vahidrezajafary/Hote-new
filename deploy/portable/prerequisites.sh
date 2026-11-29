#!/bin/sh
set -eu
[ "$(id -u)" = 0 ] || { echo 'Run with sudo'; exit 1; }
. /etc/os-release
[ "$ID" = ubuntu ] && [ "$(uname -m)" = x86_64 ] || { echo 'Ubuntu x86-64 is required'; exit 1; }
apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y ca-certificates curl python3 openssl
if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
 install -m 0755 -d /etc/apt/keyrings
 curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
 chmod a+r /etc/apt/keyrings/docker.asc
 printf 'deb [arch=amd64 signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu %s stable\n' "$VERSION_CODENAME" > /etc/apt/sources.list.d/docker.list
 apt-get update -qq
 DEBIAN_FRONTEND=noninteractive apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker
echo 'Prerequisites ready. No cloud resources, subscriptions or firewall rules were created.'
