import runpy, tempfile, types
from pathlib import Path
r=types.SimpleNamespace(**runpy.run_path(str(Path(__file__).resolve().parents[1]/'scripts/payapp-relay.py')))
with tempfile.TemporaryDirectory() as d:
 db=d+'/test'
 r.init_db(db)
 cfg=dict.fromkeys(r.REQUIRED,'dummy')
 calls=[]
 def send(f):
    calls.append(f)
    return {'state':'1'}
 def run(n,b,a,fn=send):
    ident='12345678-1234-1234-1234-12345678900'+str(n)
    with r.db_connect(db) as c:
        c.execute("insert or ignore into intents values(?,?,?,1000,'accepted',?,null,null)",(ident,'x','x',str(n)))
    return r.cancel_intent(cfg,db,dict(id=ident,refunded=b,amount=a),fn)[0]
 assert run(1,-1,0)==200 and calls[-1]['cancelmode']=='ready'
 assert run(2,0,1000)==200 and calls[-1]['partcancel']=='0'
 assert run(3,0,700)==200 and calls[-1]['cancelprice']=='700'
 assert run(3,0,500)==409 and run(3,700,301)==400
 assert run(3,700,300)==200 and calls[-1]['cancelprice']=='300'
 def timeout(f): raise TimeoutError()
 try: run(4,0,500,timeout)
 except TimeoutError: pass
 assert run(4,0,500)==409
 assert run(5,0,500,lambda f:{'state':'0'})==422
 print('ok')
