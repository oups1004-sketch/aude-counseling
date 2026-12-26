import type {Template} from './templates'
export function fields(t?:Template){
 if(!t)return []
 const text=[t.content,t.extra,...(t.buttons||[]).flatMap(b=>[b.linkMo,b.linkPc,b.buttonName])].join(' ')
 return [...new Set([...(text.match(/#\{[^}]+\}/g)||[]),...(t.variables||[]).map(v=>v.name).filter(Boolean)].map(x=>x.replace(/^#\{|\}$/g,'')))]
}
export function usable(t:Template){
 return t.status==='APPROVED'&&!t.name.includes('인증번호')&&!fields(t).includes('인증번호')&&!t.buttons?.some(b=>[b.linkMo,b.linkPc].some(x=>x?.includes('#{')))
}
