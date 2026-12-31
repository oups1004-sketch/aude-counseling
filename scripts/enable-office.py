"""Run as root on the existing AUDE relay. Does not change credentials."""
import pathlib, subprocess, time, shutil, urllib.request, os
p = pathlib.Path('/opt/aude-relay/relay.py')
src = p.read_text()
marker = '    def do_GET(self):\n'
post = '    def do_POST(self):\n'

if src.count(marker)!=1 or src.count(post)!=1 or '/v1/templates' not in src:
    raise SystemExit('Check relay version')
addition = '''    def office_request(self):
        import hashlib, threading
        route = {("GET","/v1/office/balance"):"/cash/v1/balance",("GET","/v1/office/history"):"/messages/v4/list?limit=50",("POST","/v1/office/send"):"/messages/v4/send-many/detail"}.get((self.command,self.path))
        import re
        gid=self.headers.get("X-Aude-Cursor","")
        if self.command=="GET" and re.fullmatch(r"G[A-Za-z0-9]{10,63}",gid):
            if self.path=="/v1/office/group": route="/messages/v4/groups/"+gid
            if self.path=="/v1/office/original": route="/messages/v4/list?limit=2&groupId="+gid
        if not route or not self.authorized():
            return self.reply(403,{})
        if self.path.endswith("/history"):
            from urllib.parse import urlencode
            cursor = self.headers.get("X-Aude-Cursor")
            if cursor:
                route += "&" + urlencode({"startKey":cursor})
        auth = self.headers.get("Authorization","")
        if not auth.startswith("HMAC-SHA256 ") or len(auth)>1024:
            return self.reply(400,{})
        if not SLOTS.acquire(blocking=False):
            return self.reply(429,{})
        conn=None
        try:
            body=None
            if self.command=="POST":
                size=int(self.headers.get("Content-Length","0"))
                if not 0<size<32768:
                    return self.reply(400,{})
                body=self.rfile.read(size)
                messages=json.loads(body)["messages"]
                if len(messages)!=1:
                    return self.reply(400,{})
                retry=messages[0].get("customFields",{}).get("retryOf")
                if retry:
                    if not re.fullmatch(r"M[A-Za-z0-9]{10,63}",retry): return self.reply(400,{})
                    import os
                    # Atomic claim survives service restarts. Never replay uncertain deliveries.
                    directory="/tmp/aude-office-retries"
                    try: os.mkdir(directory,0o700)
                    except FileExistsError: pass
                    if os.path.islink(directory) or os.stat(directory).st_uid!=os.geteuid() or os.stat(directory).st_mode & 0o077:
                        return self.reply(503,{})
                    try:
                        with open(directory+"/"+retry,"x"): pass
                    except FileExistsError: return self.reply(409,{})
                key=hashlib.sha256(body).hexdigest()
                with OFFICE_LOCK:
                    now=time.monotonic()
                    for k in list(OFFICE_RECENT):
                        if now-OFFICE_RECENT[k]>60: del OFFICE_RECENT[k]
                    if key in OFFICE_RECENT or len(OFFICE_RECENT)>=20:
                        return self.reply(429,{})
                    OFFICE_RECENT[key]=now
            conn=http.client.HTTPSConnection("api.solapi.com",timeout=9)
            conn.request(self.command,route,body=body,headers={"Authorization":auth,"Content-Type":"application/json"})
            res=conn.getresponse()
            if res.status!=200:
                return self.reply(res.status if res.status>=400 else 502,{})
            data=json.loads(res.read(2097152))
            if self.path.endswith("/history"):
                rows=data.get("messageList",{})
                data={"nextKey":data.get("nextKey") or None,"rows":[dict(groupId=m.get("groupId"),messageId=m.get("messageId") or m.get("_id"),detail=(None if ("인증" in str(m.get("text")) or "KA01TP221027002252645FPwAcO9SguY" in str(m) or "OTP" in str(m.get("text")).upper()) else m.get("text")),reason=m.get("reason"),replacement=m.get("replacement"),to=str(m.get("to",""))[-4:],type=m.get("type"),date=m.get("dateCreated"),code=m.get("statusCode"),manual=(m.get("customFields") or {}).get("source")=="office",template=(m.get("kakaoOptions") or {}).get("templateId")) for m in (rows.values() if isinstance(rows,dict) else rows)]}
            return self.reply(200,data)
        except (OSError,ValueError,KeyError,TypeError,AttributeError,http.client.HTTPException):
            return self.reply(502,{})
        finally:
            if conn: conn.close()
            SLOTS.release()
'''
hook='        if self.path.startswith("/v1/office/"): return self.office_request()\n'
if '/v1/office/' in src:
    start=src.index("    def office_request(self):")
    end=src.index(marker,start)
    updated=src[:start]+addition+src[end:]
else:
    updated=src.replace(marker,addition+marker+hook).replace(post,post+hook)
    updated=updated.replace('class Relay(', 'import threading, time\nOFFICE_LOCK=threading.Lock()\nOFFICE_RECENT={}\nclass Relay(',1)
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

