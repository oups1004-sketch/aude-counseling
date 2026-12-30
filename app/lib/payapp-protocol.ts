import {createHmac,timingSafeEqual} from 'node:crypto'
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const hex=/^[0-9a-f]{64}$/
const number=/^\d{1,30}$/
export function providerLink(value:unknown):value is string{
 if(typeof value!=='string'||value.length>2048)return false
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='payapp.kr'||u.hostname.endsWith('.payapp.kr'))}catch{return false}
}
export function verifySignature(body:Buffer,signature:string|null,token:string|undefined){
 if(!token||!hex.test(token)||!signature||!hex.test(signature))return false
 return timingSafeEqual(Buffer.from(signature,'hex'),createHmac('sha256',token).update(body).digest())
}
function date(value:string|undefined){
 if(!value)return null
 const m=/^(\d{4})-?(\d{2})-?(\d{2})(?:[ T]?\d{2}:?\d{2}:?\d{2})?$/.exec(value)
 if(!m)return null
 const d=m.slice(1,4).join('-'),t=new Date(d+'T00:00:00Z')
 return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===d?d:null
}
const kinds:Record<string,string>={'4':'paid','8':'cancelled','32':'cancelled','9':'full','64':'full','70':'partial','71':'partial','10':'waiting'}
export function feedbackPayload(raw:Buffer){
 const x=JSON.parse(raw.toString('utf8')) as Record<string,string>
 if(!x||Array.isArray(x)||Object.entries(x).some(([k,v])=>!['var1','var2','mul_no','price','pay_state','pay_type','pay_date','responsedate','orig_mul_no','orig_price','canceldate'].includes(k)||typeof v!=='string'||v.length>128))throw Error('invalid fields')
 const kind=kinds[x.pay_state],amount=Number(x.price),original=Number(x.orig_price)
 if(!uuid.test(x.var1)||!hex.test(x.var2)||!number.test(x.mul_no)||!number.test(x.price)||!Number.isSafeInteger(amount)||amount<1||amount>1e9||!kind||!/^\d{14}$/.test(x.responsedate))throw Error('invalid feedback')
 if(kind==='partial'&&(!number.test(x.orig_mul_no)||!number.test(x.orig_price)||!Number.isSafeInteger(original)||original<amount||original>1e9))throw Error('invalid partial')
 return {p_id:x.var1,p_nonce:x.var2,p_kind:kind,p_mul:x.mul_no,p_original:kind==='partial'?x.orig_mul_no:null,p_amount:amount,p_original_amount:kind==='partial'?original:null,p_date:date(kind==='paid'?x.pay_date:kind==='full'||kind==='partial'?x.canceldate:x.responsedate)}
}
