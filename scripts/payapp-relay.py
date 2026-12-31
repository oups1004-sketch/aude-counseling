"""AUDE PayApp relay, separately hosted on the existing fixed-IP VPS.

Outbound payment creation remains disabled unless PAYAPP_LIVE=1. Enable only
after the Office has a durable payment intent ledger and verified feedback API.
No provider keys, card details, customer phone, or full callback are logged.
"""
import datetime
import hashlib
import hmac
import http.client
import json
import os
from pathlib import Path
import re
import sqlite3
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit
from zoneinfo import ZoneInfo

VERSION = "1.1.0"
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
HEX = re.compile(r"[a-f0-9]{64}")
NUM = re.compile(r"[1-9][0-9]{0,19}")
PHONE = re.compile(r"010[0-9]{8}")
DATE = re.compile(r"[0-9]{14}")
MAX_AMOUNT = 1000000000
FEEDBACK_URL = "https://relay.audecounseling.com/payapp/feedback"
RETURN_URL = "https://www.audecounseling.com/account?view=payments"
REQUIRED = ("PAYAPP_USER_ID", "PAYAPP_LINK_KEY", "PAYAPP_LINK_VALUE", "PAYAPP_REQUEST_KEY")
SLOTS = threading.BoundedSemaphore(12)


def same(a, b):
    return isinstance(a, str) and isinstance(b, str) and hmac.compare_digest(a.encode(), b.encode())


def cfg(directory):
    values = {}
    for line in (directory / "credentials.env").read_text().splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        key, sep, val = line.partition("=")
        if not sep or key not in REQUIRED or key in values or not val.strip() or any(c.isspace() for c in val):
            raise ValueError("Invalid PayApp credential configuration")
        values[key] = val
    token = (directory / "token").read_text().strip()
    if set(values) != set(REQUIRED) or not HEX.fullmatch(token):
        raise ValueError("Missing credential configuration")
    return values, token


def signature(values, date):
    return hashlib.sha256((values["PAYAPP_USER_ID"] + date + values["PAYAPP_REQUEST_KEY"]).encode()).hexdigest()


def db_connect(path):
    c = sqlite3.connect(path, timeout=5)
    c.row_factory = sqlite3.Row
    return c


def init_db(path):
    with db_connect(path) as c:
        c.execute("""CREATE TABLE IF NOT EXISTS cancellations (
          intent TEXT, baseline INTEGER, amount INTEGER, result TEXT, created TEXT,
          PRIMARY KEY(intent,baseline))""")
        c.execute("""CREATE TABLE IF NOT EXISTS intents (
          id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, noncehash TEXT NOT NULL,
          amount INTEGER NOT NULL, state TEXT NOT NULL, mul_no TEXT UNIQUE,
          payurl TEXT, errcode TEXT
        )""")


def canonical(payload):
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def payapp_link(value):
    if not isinstance(value, str) or len(value) > 2048:
        return False
    try:
        u = urlsplit(value)
        return (u.scheme == "https" and u.hostname is not None and
                (u.hostname == "payapp.kr" or u.hostname.endswith(".payapp.kr"))
                and u.username is None and u.password is None and u.port in (None, 443))
    except ValueError:
        return False


def call_api(fields):
    # Do not follow redirects or retry ambiguous POSTs.
    conn = http.client.HTTPSConnection("api.payapp.kr", timeout=12)
    try:
        conn.request("POST", "/oapi/v2", urlencode(fields).encode(),
                     {"Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
        r = conn.getresponse()
        body = r.read(65537)
        if r.status != 200 or len(body) > 65536:
            raise ValueError("Unconfirmed response")
        parsed = parse_qs(body.decode("utf-8"), keep_blank_values=True, max_num_fields=100)
        if any(len(v) != 1 for v in parsed.values()):
            raise ValueError("Ambiguous response")
        return {k: v[0] for k, v in parsed.items()}
    finally:
        conn.close()


def request_intent(values, token, dbpath, payload, send=call_api):
    if not isinstance(payload, dict) or set(payload) != {"id", "nonce", "amount", "phone"}:
        return 400, {"error": "invalid_request"}
    ident, nonce, amount, phone = (payload[k] for k in ("id", "nonce", "amount", "phone"))
    if not (isinstance(ident, str) and UUID.fullmatch(ident) and
            isinstance(nonce, str) and HEX.fullmatch(nonce) and
            type(amount) is int and 1000 <= amount <= MAX_AMOUNT and
            isinstance(phone, str) and PHONE.fullmatch(phone)):
        return 400, {"error": "invalid_request"}
    digest = hmac.new(token.encode(), canonical(payload), hashlib.sha256).hexdigest()
    nh = hashlib.sha256(nonce.encode()).hexdigest()
    with db_connect(dbpath) as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT * FROM intents WHERE id=?", (ident,)).fetchone()
        if row:
            if not same(row["fingerprint"], digest):
                return 409, {"error": "intent_conflict"}
            if row["state"] == "accepted":
                return 200, {"state": "accepted", "mulNo": row["mul_no"], "payUrl": row["payurl"]}
            if row["state"] == "rejected":
                return 422, {"state": "rejected", "code": row["errcode"]}
            return 409, {"state": "unknown", "error": "reconcile_before_retry"}
        c.execute("INSERT INTO intents (id,fingerprint,noncehash,amount,state) VALUES (?,?,?,?,'pending')",
                  (ident,digest,nh,amount))
    # The local intent is durably saved BEFORE any PayApp side effect.
    now = datetime.datetime.now(ZoneInfo("Asia/Seoul")).strftime("%Y%m%d%H%M%S")
    fields = {"cmd":"payrequest","userid":values["PAYAPP_USER_ID"],
              "linkkey":values["PAYAPP_LINK_KEY"],"requestdate":now,"hash":signature(values,now),
              "goodname":"아우데 서비스 이용료","price":str(amount),"recvphone":phone,
              "reqaddr":"0","feedbackurl":FEEDBACK_URL,"returnurl":RETURN_URL,
              "var1":ident,"var2":nonce,"smsuse":"y","checkretry":"y"}
    try:
        r = send(fields)
        if r.get("state") == "1" and NUM.fullmatch(r.get("mul_no","")) and payapp_link(r.get("payurl")):
            with db_connect(dbpath) as c:
                changed = c.execute("UPDATE intents SET state='accepted',mul_no=?,payurl=? WHERE id=? AND state='pending' AND (mul_no IS NULL OR mul_no=?)",
                                    (r["mul_no"],r["payurl"],ident,r["mul_no"])).rowcount
                if changed != 1:
                    raise ValueError("Intent mismatch")
            return 200, {"state":"accepted","mulNo":r["mul_no"],"payUrl":r["payurl"]}
        # An ambiguous result or provider-side explicit rejection is never replayed automatically.
        code = r.get("errno","")
        if r.get("state") == "0" and re.fullmatch(r"[0-9]{5}",code) and code not in ("70080","30053"):
            with db_connect(dbpath) as c:
                changed = c.execute("UPDATE intents SET state='rejected',errcode=? WHERE id=? AND state='pending' AND mul_no IS NULL",(code,ident)).rowcount
                if changed == 1:
                    return 422, {"state":"rejected","code":code}
    except (OSError, ValueError, sqlite3.Error, http.client.HTTPException, TypeError, KeyError):
        pass
    return 502, {"state":"unknown","error":"reconcile_before_retry"}


def cancel_intent(values, dbpath, payload, send=call_api):
    ident, base, amount = (payload.get(k) for k in ("id","refunded","amount"))
    if not isinstance(ident,str) or not UUID.fullmatch(ident) or type(base)!=int or type(amount)!=int:
        return 400, {}
    with db_connect(dbpath) as c:
        c.execute("BEGIN IMMEDIATE")
        row=c.execute("SELECT * FROM intents WHERE id=?", (ident,)).fetchone()
        if not row or row["state"]!="accepted" or not row["mul_no"]:
            return 409, {}
        total=row["amount"]
        if not ((base==-1 and amount==0) or (0<=base<total and 0<amount<=total-base)):
            return 400, {}
        now=datetime.datetime.now(ZoneInfo("Asia/Seoul")).strftime("%Y%m%d%H%M%S")
        # One attempt per verified ledger balance, even across crashes or timeouts.
        if c.execute("INSERT OR IGNORE INTO cancellations VALUES(?,?,?,'pending',?)",
                     (ident,base,amount,now)).rowcount!=1:
            return 409, {"state":"check"}
    fields={"cmd":"paycancel","userid":values["PAYAPP_USER_ID"],"linkkey":values["PAYAPP_LINK_KEY"],
            "requestdate":now,"hash":signature(values,now),"mul_no":row["mul_no"],
            "cancelmemo":"결제 요청 철회" if base==-1 else "센터 환불 처리"}
    if base==-1:
        fields["cancelmode"]="ready"
    elif amount<total:
        fields.update(partcancel="1",cancelprice=str(amount))
    else:
        fields["partcancel"]="0"
    result=send(fields)
    state={"1":"accepted","0":"rejected"}.get(result.get("state"),"unknown")
    with db_connect(dbpath) as c:
        c.execute("UPDATE cancellations SET result=? WHERE intent=? AND baseline=?", (state,ident,base))
    return (200 if state=="accepted" else 422 if state=="rejected" else 502), {"state":state}


def verify_feedback(values, dbpath, fields):
    # The provider's hash only authenticates userid/date; also require its secret
    # comparison values AND the one-time per-intent nonce, amount and transaction number.
    if not all(same(fields.get(key),values[name]) for key,name in
               (("userid","PAYAPP_USER_ID"),("linkkey","PAYAPP_LINK_KEY"),("linkval","PAYAPP_LINK_VALUE"))):
        return None
    date = fields.get("responsedate","")
    if not DATE.fullmatch(date) or not same(fields.get("hash","").lower(),signature(values,date)):
        return None
    ident,nonce,mul,price,state = (fields.get(k,"") for k in ("var1","var2","mul_no","price","pay_state"))
    if not (UUID.fullmatch(ident) and HEX.fullmatch(nonce) and NUM.fullmatch(mul) and NUM.fullmatch(price)):
        return None
    if state not in ("4","8","32","9","64","70","71","10"):
        return None
    with db_connect(dbpath) as c:
        r = c.execute("SELECT * FROM intents WHERE id=?",(ident,)).fetchone()
        if not r or r["state"] == "rejected" or not same(r["noncehash"],hashlib.sha256(nonce.encode()).hexdigest()):
            return None
        partial = state in ("70","71")
        original = fields.get("orig_mul_no","") if partial else mul
        if not NUM.fullmatch(original) or r["mul_no"] not in (None,original):
            return None
        if partial:
            if fields.get("orig_price") != str(r["amount"]) or not 0 < int(price) <= r["amount"]:
                return None
        elif int(price) != r["amount"]:
            return None
        if r["mul_no"] is None:
            # The first verified callback can arrive before the payrequest response.
            try:
                changed = c.execute("UPDATE intents SET mul_no=? WHERE id=? AND mul_no IS NULL AND state='pending'",(original,ident)).rowcount
                if changed != 1:
                    return None
            except sqlite3.IntegrityError:
                return None
    # Whitelist fields. Never forward card number, phone, bank account, address or provider secrets.
    return {k:fields[k] for k in ("var1","var2","mul_no","price","pay_state","pay_type","pay_date",
                                  "responsedate","orig_mul_no","orig_price","canceldate") if k in fields}


def forward(token, fields):
    body = canonical(fields)
    mac = hmac.new(token.encode(), body, hashlib.sha256).hexdigest()
    conn = http.client.HTTPSConnection("www.audecounseling.com", timeout=10)
    try:
        conn.request("POST","/api/payapp/feedback",body,{"Content-Type":"application/json","X-Aude-PayApp-Signature":mac})
        r=conn.getresponse()
        return r.status==200 and r.read(32)==b"SUCCESS"
    finally:
        conn.close()


class Relay(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(12)

    def reply(self, status, payload, raw=False):
        b = payload if raw else canonical(payload)
        self.send_response(status)
        self.send_header("Content-Type","text/plain; charset=utf-8" if raw else "application/json")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length",str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def auth(self):
        return same(self.headers.get("X-Aude-PayApp-Token"),self.server.token)

    def do_GET(self):
        if self.path != "/payapp/health":
            return self.reply(404,{"error":"not_found"})
        if not self.auth():
            return self.reply(403,{"error":"forbidden"})
        return self.reply(200,{"ready":True,"live":self.server.live,"version":VERSION})

    def do_POST(self):
        if self.path not in ("/payapp/request","/payapp/feedback"):
            return self.reply(404,{"error":"not_found"})
        if self.path == "/payapp/request" and not self.auth():
            return self.reply(403,{"error":"forbidden"})
        if not self.server.live:
            return self.reply(503,{"error":"payments_disabled"})
        if not SLOTS.acquire(False):
            return self.reply(503,{"error":"busy"})
        try:
            size=int(self.headers.get("Content-Length","0"))
            if self.headers.get("Transfer-Encoding") or not 0<size<=32768:
                return self.reply(400,{"error":"invalid_body"})
            body=self.rfile.read(size)
            if len(body)!=size:
                return self.reply(400,{"error":"invalid_body"})
            if self.path == "/payapp/request":
                if self.headers.get_content_type()!="application/json":
                    return self.reply(415,{"error":"content_type"})
                payload=json.loads(body)
                if isinstance(payload,dict) and payload.get("action")=="cancel":
                    status,data=cancel_intent(self.server.values,self.server.dbpath,payload)
                else:
                    status,data=request_intent(self.server.values,self.server.token,self.server.dbpath,payload)
                return self.reply(status,data)
            if self.headers.get_content_type()!="application/x-www-form-urlencoded":
                return self.reply(415,{"error":"content_type"})
            parsed=parse_qs(body.decode("utf-8"),keep_blank_values=True,max_num_fields=200)
            if any(len(v)!=1 for v in parsed.values()):
                return self.reply(400,{"error":"invalid_body"})
            fields=verify_feedback(self.server.values,self.server.dbpath,{k:v[0] for k,v in parsed.items()})
            if fields is None:
                return self.reply(403,{"error":"invalid_feedback"})
            if forward(self.server.token,fields):
                return self.reply(200,b"SUCCESS",True)
            return self.reply(503,{"error":"not_committed"})
        except (ValueError, OSError, sqlite3.Error, http.client.HTTPException):
            return self.reply(502,{"error":"unconfirmed"})
        finally:
            SLOTS.release()


def run():
    directory=Path(os.environ.get("CREDENTIALS_DIRECTORY","/etc/aude-payapp"))
    values,token=cfg(directory)
    dbpath=Path(os.environ.get("STATE_DIRECTORY","/var/lib/aude-payapp"))/"intents.sqlite3"
    init_db(dbpath)
    with ThreadingHTTPServer(("127.0.0.1",8766),Relay) as server:
        server.values,server.token,server.dbpath=values,token,dbpath
        server.live=os.environ.get("PAYAPP_LIVE")=="1"
        server.serve_forever()


if __name__=="__main__":
    run()
