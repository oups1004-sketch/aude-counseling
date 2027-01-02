#!/usr/bin/env bash
# Installs only the read-only metrics service. Never edits Caddy, payment, or SMS configuration.
set -euo pipefail
[[ $(id -u) == 0 ]] || { echo "Run with sudo." >&2; exit 1; }
[[ -d /run/systemd/system ]] || { echo "systemd is required." >&2; exit 1; }
command -v python3 >/dev/null
command -v ss >/dev/null
source_file="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)/system-metrics.py"
[[ -f "$source_file" ]] || { echo "Place system-metrics.py beside this script." >&2; exit 1; }
unit_file=/etc/systemd/system/aude-metrics.service
env_file=/etc/aude-metrics.env
# Avoid overwriting an unrelated service or pre-existing port owner.
if [[ -f "$unit_file" ]] && ! grep -q '^# AUDE metrics collector managed setup$' "$unit_file"; then
  echo "Existing unit is not managed by this installer; stop and review." >&2; exit 1
fi
if ! systemctl is-active --quiet aude-metrics.service && ss -H -ltn 'sport = :8795' | grep -q .; then
  echo "Port 8795 is already in use; stop and review." >&2; exit 1
fi
install -d -m 0755 /opt/aude-metrics
install -m 0644 "$source_file" /opt/aude-metrics/system-metrics.py
if [[ ! -e "$env_file" ]]; then
  (umask 077; python3 -c 'import secrets; print("AUDE_METRICS_TOKEN="+secrets.token_hex(32))' > "$env_file")
fi
chown root:root "$env_file"
chmod 0600 "$env_file"
cat > "$unit_file" <<'UNIT'
# AUDE metrics collector managed setup
[Unit]
Description=AUDE read-only host metrics collector
After=network.target
[Service]
Type=simple
DynamicUser=yes
EnvironmentFile=/etc/aude-metrics.env
ExecStart=/usr/bin/python3 /opt/aude-metrics/system-metrics.py
Restart=on-failure
RestartSec=3
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
UMask=0077
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable aude-metrics.service
systemctl restart aude-metrics.service
sleep 1
systemctl is-active --quiet aude-metrics.service
python3 - <<'PYTEST'
import json, urllib.request, urllib.error
env = open('/etc/aude-metrics.env').read().strip()
token = env.split('=', 1)[1]
url = 'http://127.0.0.1:8795/metrics'
try:
    urllib.request.urlopen(url, timeout=5)
    raise RuntimeError('unauthenticated request unexpectedly succeeded')
except urllib.error.HTTPError as e:
    if e.code != 401:
        raise
request = urllib.request.Request(url, headers={'Authorization': 'Bearer '+token})
with urllib.request.urlopen(request, timeout=12) as response:
    data = json.load(response)
assert all(isinstance(data[k], (int,float)) and 0 <= data[k] <= 100 for k in ('cpu','memory','disk'))
print('Local metrics authenticated and verified. Caddy and Vercel are not modified.')
PYTEST
