import datetime
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import threading
import urllib.error
import urllib.request

module=Path(__file__).resolve().parents[1]/"scripts/payapp-relay.py"
spec=importlib.util.spec_from_file_location("relay",module)
r=importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
values=dict(PAYAPP_USER_ID="mock",PAYAPP_LINK_KEY="mock-key",PAYAPP_LINK_VALUE="mock-val",PAYAPP_REQUEST_KEY="mock-secret")
token="a"*64
ident="11111111-1111-4111-8111-111111111111"
nonce="b"*64
data={"id":ident,"nonce":nonce,"phone":"01012345678","amount":1000}
calls=[]
def mock(fields):
    calls.append(fields)
    assert fields["price"]=="1000"
    assert fields["hash"]==r.signature(values,fields["requestdate"])
    assert fields["var1"]==ident and fields["var2"]==nonce
    assert fields["feedbackurl"]==r.FEEDBACK_URL
    assert "name" not in fields
    return {"state":"1","mul_no":"1234","payurl":"https://payapp.kr/mock"}

with tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    p=d/"intents.sqlite3"
    (d/"credentials.env").write_text("\n".join(k+"="+v for k,v in values.items()))
    (d/"token").write_text(token+"\n")
    assert r.cfg(d)==(values,token)
    r.init_db(p)
    assert r.request_intent(values,token,p,data,mock)==(200,{"state":"accepted","mulNo":"1234","payUrl":"https://payapp.kr/mock"})
    assert r.request_intent(values,token,p,data,mock)[0]==200
    assert len(calls)==1
    assert r.request_intent(values,token,p,{**data,"amount":2000},mock)[0]==409
    assert len(calls)==1
    assert r.request_intent(values,token,p,{**data,"id":"bad"},mock)[0]==400
    timeout_id="33333333-3333-4333-8333-333333333333"
    def timeout(fields):
        calls.append(fields)
        raise TimeoutError()
    assert r.request_intent(values,token,p,{**data,"id":timeout_id},timeout)[0]==502
    assert r.request_intent(values,token,p,{**data,"id":timeout_id},timeout)[0]==409
    assert len(calls)==2
    date="20261230160000"
    f={"userid":"mock","linkkey":"mock-key","linkval":"mock-val","responsedate":date,
       "hash":r.signature(values,date),"var1":ident,"var2":nonce,"mul_no":"1234","price":"1000",
       "pay_state":"4","pay_type":"1","card_num":"DO NOT FORWARD","recvphone":"01012345678"}
    verified=r.verify_feedback(values,p,f)
    assert verified and "card_num" not in verified and "recvphone" not in verified and "linkkey" not in verified
    assert r.verify_feedback(values,p,{**f,"price":"2000"}) is None
    assert r.verify_feedback(values,p,{**f,"hash":"0"*64}) is None
    assert r.verify_feedback(values,p,{**f,"var2":"c"*64}) is None
    assert r.verify_feedback(values,p,{**f,"mul_no":"1235"}) is None
    partial={**f,"pay_state":"70","mul_no":"1235","orig_mul_no":"1234","orig_price":"1000","price":"700"}
    assert r.verify_feedback(values,p,partial)
    assert r.verify_feedback(values,p,{**partial,"price":"1001"}) is None
    assert r.verify_feedback(values,p,{**partial,"orig_price":"1001"}) is None
    # Payment callback after an ambiguous response binds the matching transaction exactly once.
    late={**f,"var1":timeout_id,"mul_no":"9876"}
    assert r.verify_feedback(values,p,late)
    assert r.verify_feedback(values,p,{**late,"mul_no":"9877"}) is None
    assert not r.payapp_link("https://payapp.kr.evil.example/test")
    assert not r.payapp_link("https://evil.example@payapp.kr/test")
    assert not r.payapp_link("http://payapp.kr/test")
    with r.ThreadingHTTPServer(("127.0.0.1",0),r.Relay) as server:
        server.token,server.values,server.dbpath,server.live=token,values,p,False
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        url="http://127.0.0.1:"+str(server.server_port)
        def get(path,authorized=True,body=None):
            req=urllib.request.Request(url+path,data=body,headers={"X-Aude-PayApp-Token":token if authorized else "wrong","Content-Type":"application/json"})
            try:
                with urllib.request.urlopen(req,timeout=2) as response:
                    return response.status,json.load(response)
            except urllib.error.HTTPError as e:
                return e.code,json.load(e)
        assert get("/payapp/health")[1]["live"] is False
        assert get("/payapp/health",False)[0]==403
        assert get("/payapp/request",False,b"{}")[0]==403
        assert get("/payapp/request",True,b"{}")[0]==503
        assert get("/payapp/feedback",False,b"{}")[0]==503
        server.shutdown()
        thread.join(2)
print("PASS PayApp offline: signed requests, durable idempotency, ambiguous failure, authenticated callbacks, amount/nonce/transaction validation, secret filtering, disabled production gate")
