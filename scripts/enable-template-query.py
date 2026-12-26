"""Run as root on the existing AUDE relay. Does not change credentials."""
import pathlib, subprocess, time, shutil, urllib.request, os
p = pathlib.Path('/opt/aude-relay/relay.py')
src = p.read_text()
marker = '    def do_GET(self):\n'
if src.count(marker)!=1 or '/v1/templates' in src or 'class Relay(' not in src:
    raise SystemExit('Check relay version or existing installation')
addition = '''        if self.path.split("?",1)[0] == "/v1/templates":
            if not self.authorized():
                return self.reply(401, {})
            auth = self.headers.get("Authorization","")
            if not auth.startswith("HMAC-SHA256 ") or len(auth)>1024:
                return self.reply(400, {})
            from urllib.parse import parse_qs, urlencode
            cursor = parse_qs(self.path.partition("?")[2]).get("startKey",[""])[0]
            if len(cursor)>512:
                return self.reply(400,{})
            params = {"limit":"20"}
            if cursor:
                params["startKey"]=cursor
            if not SLOTS.acquire(blocking=False):
                return self.reply(429,{})
            conn = None
            try:
                conn = http.client.HTTPSConnection("api.solapi.com", timeout=8)
                conn.request("GET","/kakao/v2/templates/?"+urlencode(params),headers={"Authorization":auth})
                res = conn.getresponse()
                raw = res.read(2097153)
                if res.status!=200:
                    return self.reply(res.status if res.status>=400 else 502, {})
                if len(raw)>2097152:
                    return self.reply(502,{})
                return self.reply(200,json.loads(raw))
            except (OSError, ValueError, http.client.HTTPException):
                return self.reply(502,{})
            finally:
                if conn:
                    conn.close()
                SLOTS.release()
'''
updated=src.replace(marker,marker+addition)
compile(updated,str(p),'exec')
backup=p.with_suffix('.bak-'+str(time.time_ns()))
shutil.copy2(p,backup)
tmp=p.with_suffix('.new')
tmp.write_text(updated)
shutil.copymode(p,tmp)
os.replace(tmp,p)
try:
    subprocess.run(['systemctl','restart','aude-relay'],check=True)
    time.sleep(1)
    req=urllib.request.Request('http://127.0.0.1:8765/v1/check',headers={'X-Aude-Relay-Token':pathlib.Path('/etc/aude-relay/token').read_text().strip()})
    with urllib.request.urlopen(req,timeout=4) as res:
        if res.status!=200: raise RuntimeError('Health check failed')
except BaseException:
    shutil.copy2(backup,p)
    subprocess.run(['systemctl','restart','aude-relay'],check=True)
    raise
print('Relay updated. Backup:',backup)
