#!/usr/bin/env bash
# Install only the DISABLED PayApp relay. No payment or refund is requested.
# Use with the matching payapp-relay.py from the same Git commit.
set -Eeuo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run as root."; exit 1; }
source_file="${1:-$(dirname "$0")/payapp-relay.py}"
unit=/etc/systemd/system/aude-payapp.service
dest=/opt/aude-payapp/relay.py
conf=/etc/caddy/Caddyfile
backup="/etc/caddy/Caddyfile.before-payapp.$(date +%Y%m%d%H%M%S)"
[ -f "$source_file" ] && [ -f "$conf" ] || { echo "Missing source or Caddy configuration."; exit 1; }
[ -f /etc/aude-payapp/credentials.env ] && [ -f /etc/aude-payapp/token ] || { echo "Missing prepared credentials."; exit 1; }
[ "$(stat -c %a /etc/aude-payapp/credentials.env)" = 600 ] && [ "$(stat -c %a /etc/aude-payapp/token)" = 600 ] || { echo "Credentials must have permission 600."; exit 1; }
[ ! -e "$unit" ] && [ ! -e "$dest" ] || { echo "PayApp relay files already exist; stop and inspect instead of overwriting."; exit 1; }
if ss -ltnH | awk '{print $4}' | grep -q ':8766$'; then echo "Port 8766 is in use."; exit 1; fi
systemctl is-active --quiet aude-relay
systemctl is-active --quiet caddy
# Refuse unexpected configuration formats; never replace existing Solapi paths.
python3 - "$conf" <<'PY'
import pathlib,sys
s=pathlib.Path(sys.argv[1]).read_text()
if s.count("relay.audecounseling.com {")!=1 or s.count("handle /v1/* {")!=1 or "handle /payapp/" in s or "reverse_proxy 127.0.0.1:8765" not in s:
    raise SystemExit("Unexpected Caddy structure. Stop and inspect.")
PY
python3 - "$source_file" <<'PY'
import importlib.util, pathlib, sys
s=importlib.util.spec_from_file_location("payapp_relay",sys.argv[1])
m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
try:
    m.cfg(pathlib.Path("/etc/aude-payapp"))
except Exception:
    raise SystemExit("Credential format invalid. Check locally without displaying values.")
print("Credential configuration OK")
PY
modified=0
installed=0
rollback() {
    rc=$?
    trap - ERR
    if [ "$modified" -eq 1 ]; then
        cp -a "$backup" "$conf"
        systemctl reload caddy || true
    fi
    if [ "$installed" -eq 1 ]; then
        systemctl disable --now aude-payapp >/dev/null 2>&1 || true
        rm -f "$unit" "$dest"
        systemctl daemon-reload || true
    fi
    echo "Installation stopped; existing relay configuration restored. Credentials retained."
    exit "$rc"
}
trap rollback ERR
install -d -m 755 /opt/aude-payapp
installed=1
install -m 644 "$source_file" "$dest"
cat > "$unit" <<'UNIT'
[Unit]
Description=AUDE PayApp disabled relay
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
DynamicUser=yes
StateDirectory=aude-payapp
StateDirectoryMode=0700
LoadCredential=credentials.env:/etc/aude-payapp/credentials.env
LoadCredential=token:/etc/aude-payapp/token
Environment=PAYAPP_LIVE=0
ExecStart=/usr/bin/python3 /opt/aude-payapp/relay.py
Restart=on-failure
RestartSec=3
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6

[Install]
WantedBy=multi-user.target
UNIT
chmod 644 "$unit"
systemctl daemon-reload
systemctl enable --now aude-payapp
# Authenticated health and disabled payment endpoint; never print the token.
python3 - <<'PY'
import json,pathlib,time,urllib.request,urllib.error
token=pathlib.Path("/etc/aude-payapp/token").read_text().strip()
url="http://127.0.0.1:8766/payapp/"
for attempt in range(10):
    try:
        with urllib.request.urlopen(urllib.request.Request(url+"health",headers={"X-Aude-PayApp-Token":token}),timeout=3) as response:
            data=json.load(response)
        assert data["ready"] and data["live"] is False
        break
    except Exception:
        if attempt==9: raise SystemExit("Local disabled relay health check failed.")
        time.sleep(1)
try:
    urllib.request.urlopen(urllib.request.Request(url+"request",data=b"{}",headers={"X-Aude-PayApp-Token":token,"Content-Type":"application/json"}),timeout=3)
    raise SystemExit("Payment route unexpectedly enabled.")
except urllib.error.HTTPError as e:
    if e.code!=503: raise SystemExit("Payment gate check failed.")
print("Local PayApp relay healthy; payments DISABLED")
PY
cp -a "$conf" "$backup"
tmp=$(mktemp /etc/caddy/Caddyfile.payapp.XXXXXX)
python3 - "$conf" "$tmp" <<'PY'
import pathlib,sys
s=pathlib.Path(sys.argv[1]).read_text()
needle="handle /v1/* {"
s=s.replace(needle,"handle /payapp/* {\n                reverse_proxy 127.0.0.1:8766\n        }\n        "+needle,1)
pathlib.Path(sys.argv[2]).write_text(s)
PY
if ! caddy validate --config "$tmp" --adapter caddyfile; then rm -f "$tmp"; false; fi
modified=1
cat "$tmp" > "$conf"
rm -f "$tmp"
systemctl reload caddy
systemctl is-active --quiet aude-relay
systemctl is-active --quiet caddy
systemctl is-active --quiet aude-payapp
python3 - <<'PY'
import json,pathlib,urllib.request
token=pathlib.Path("/etc/aude-payapp/token").read_text().strip()
base="https://relay.audecounseling.com"
with urllib.request.urlopen(base+"/health",timeout=8) as response:
    assert response.read()==b"AUDE relay HTTPS OK"
with urllib.request.urlopen(urllib.request.Request(base+"/payapp/health",headers={"X-Aude-PayApp-Token":token}),timeout=8) as response:
    data=json.load(response)
    assert data["ready"] and data["live"] is False
print("HTTPS health OK; existing Solapi route preserved")
PY
trap - ERR
echo "PayApp relay installed safely. Payment requests remain DISABLED."
