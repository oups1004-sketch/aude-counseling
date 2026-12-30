import type {Template} from './templates'
import {alerts} from '../../lib/alert-ids'
const sample:Record<string,string>={이름:'김아우',예약일시:'12월 29일 14:00',변경전일시:'12월 29일 14:00',변경후일시:'12월 30일 16:00',진행방식:'Google Meet 비대면',신청항목:'개인상담',인증번호:'••••••'}
export function Preview({t,values,sms=false,text='',fallback=false}:{t?:Template;values?:Record<string,string>;sms?:boolean;text?:string;fallback?:boolean}){
 const fill=(s:string)=>s.replace(/#\{([^}]+)\}/g,(_,key)=>values?values[key]?.trim()||'['+key+']':sample[key.replace(/\s/g,'')]||'['+key+']')
 const body=sms?text:fill(t?.content||'')
 return <div className="audeSamples">
 {!sms&&<div className="talkSample"><header>카카오 알림톡{!values?' 예시':''}</header><section>{body||'템플릿을 선택해 주세요.'}{t?.extra&&<div>{fill(t.extra)}</div>}{t?.buttons?.map((b,i)=><span key={i}>{fill(b.buttonName)}</span>)}</section></div>}
 {(sms||fallback)&&<div className="smsSample"><header>{sms?'문자':'대체문자 예시'} · 070-4507-1330</header>{!sms&&t?.templateId===alerts.otp.id?'인증번호는 문자로 대체 발송하지 않습니다.':<><section>{body||'내용을 입력해 주세요.'}{!sms&&t?.templateId===alerts.consent.id&&t.buttons?.filter(b=>b.linkMo).map((b,i)=><div key={i}>{fill(b.buttonName)}{'\n'}{fill(b.linkMo!)}</div>)}</section></>}</div>}
 </div>
}
