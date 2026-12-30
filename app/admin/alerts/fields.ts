import {alerts} from '../../lib/alert-ids'
import type {Template} from './templates'
export function fields(t?:Template){
 if(!t)return []
 const text=[t.content,t.extra,...(t.buttons||[]).flatMap(b=>[b.linkMo,b.linkPc,b.buttonName])].join(' ')
 return Array.from(new Set([...(text.match(/#\{[^}]+\}/g)||[]),...(t.variables||[]).map(v=>v.name).filter(Boolean)].map(x=>x.replace(/^#\{|\}$/g,''))))
}
export function usable(t:Template){
 if(t.templateId===alerts.otp.id||t.templateId===alerts.consent.id)return false
 const copy=[t.content,t.extra,...(t.buttons||[]).flatMap(b=>[b.linkMo,b.linkPc,b.buttonName])].join(' ')
 if(/view=chat|#conversation|1\s*:\s*1\s*(대화|메시지)|대화방/.test(copy))return false
 return t.status==='APPROVED'&&!t.name.includes('인증번호')&&!fields(t).includes('인증번호')&&!t.buttons?.some(b=>[b.linkMo,b.linkPc].some(x=>x?.includes('#{')))
}
