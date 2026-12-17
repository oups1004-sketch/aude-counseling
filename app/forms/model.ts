export const kinds=['안내문','제목','단답형','장문형','단일 선택','복수 선택','날짜','파일','동의','이미지']
export type Field={rich?:import('./Prose').Part[];id:string,label:string,type:string,choices?:string,required?:boolean,max?:number,when?:string,equals?:string,bold?:boolean,underline?:boolean,video?:boolean,image?:string}
export type Doc={key:string,rev:number,title:string,fields:Field[],sign:boolean,hidden?:boolean,group?:string}
export type Answers=Record<string,string[]>
export type Receipt={name:string,at:string,answers:Answers,ink:string,hash:string,member:string,ref:string}
export const linked=['counseling','assessment','privacy']
const note=(id:string,label:string,type='안내문',required=false):Field=>({id,label,type,required})
const doc=(key:string,title:string,fields:Field[],sign=false):Doc=>({key,title,fields,sign,rev:0})
export const defaults:Doc[]=[
 ...linked.slice(0,2).map((key,i)=>doc(key,i?'심리검사 신청서':'개인상담 신청서',[
 {...note('time','희망 요일과 시간','단답형',true),max:100},
 {...note('reason',i?'검사 신청 이유 또는 희망 검사':'상담을 신청하는 이유','장문형'),max:500}])),
 doc('privacy','개인정보 및 민감정보 수집·이용 동의서',[
 note('personal','개인정보 수집·이용','제목'),
 note('info','이름, 연락처, 연령대, 신청 항목, 희망 일정, 작성한 답변과 할인 신청 여부를 접수 확인과 일정 조율, 연락에 이용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 확정 후 상담·검사 기록은 별도 안내에 따라 관리합니다. 동의를 거부할 수 있으나 신청이 어렵습니다.'),
 note('consent','개인정보 수집·이용에 동의합니다.','동의',true),
 note('health','민감정보 수집·이용','제목'),
 note('healthInfo','신청 내용에 포함된 건강 상태와 상담·치료 경험을 신청 검토에 이용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하고 목적 달성 시 지체 없이 파기합니다. 거부해도 신청할 수 있습니다. 거부 시 건강정보를 제외해 주세요. 문의·철회 oups1004@gmail.com'),
 note('sensitiveConsent','민감정보 수집·이용에 동의합니다.','동의')]),
 doc('session','개인심리상담 동의서',[
 note('a','상담 진행과 선택의 권리','제목'),note('b','상담은 서로 합의한 목표와 일정에 따라 회기당 60분 진행합니다. 질문에 답하지 않거나 상담을 중단할 수 있습니다. 심리검사는 필요성과 비용을 먼저 안내하고 동의를 받아 진행합니다. 예약 변경과 취소·환불은 결제 전 안내한 기준에 따릅니다.'),
 note('c','비밀보장과 기록','제목'),note('d','상담자는 상담 사실과 내용을 보호하며 녹음·녹화하지 않습니다. 상담 진행을 위해 필요한 내용을 기록합니다. 생명이나 신체에 중대한 위험이 있거나 법령상 공개 의무가 있는 경우 필요한 범위에서만 정보를 제공할 수 있습니다.'),
 {...note('e','화상상담은 Google Meet으로 진행합니다. 사생활이 보호되는 장소에서 참여하고 상담을 녹음·녹화하거나 공유하지 않습니다. 연결이 끊기면 다시 접속하거나 내 상담실에서 연락해 주세요.'),video:true},
 note('f','내 상담실 메시지는 일정 조율용이며 상시 확인하지 않습니다. 긴급한 상황에서는 즉시 지역 응급기관에 도움을 요청해 주세요.'),
 note('g','안내를 이해하고 상담 진행에 동의합니다.','동의',true)],true),
 doc('feedback','상담 만족도 조사',[{...note('score','상담은 얼마나 도움이 되었나요?','단일 선택'),choices:'매우 도움됨|도움됨|보통|아쉬움'},note('talk','남기고 싶은 이야기','장문형')]),
 doc('safety','위기상황 안전계획서',['내가 알아차릴 수 있는 위기 신호','혼자서 시도할 수 있는 대처','도움이 되는 장소와 사람','연락할 사람과 연락 방법','전문기관 및 긴급 지원 연락처','주변을 더 안전하게 만드는 방법','내게 소중한 것'].map((v,i)=>note('s'+i,v,'장문형')))
]
export const options=(f:Field)=>f.type==='동의'?['동의','미동의']:(f.choices||'').split('|').map(s=>s.trim()).filter(Boolean)
export const fieldKey=(d:Doc,f:Field)=>d.key+':'+f.id
export function visible(d:Doc,a:Answers){
 const shown=new Set<string>()
 return d.fields.filter(f=>{
 if(f.when&&(!shown.has(f.when)||!a[d.key+':'+f.when]?.includes(f.equals||'')))return false
 shown.add(f.id);return true})
}
export function validate(d:Doc){
 if(!/^[a-z0-9-]{1,48}$/.test(d.key)||!d.title.trim()||d.title.length>120||!d.fields.length||d.fields.length>100||JSON.stringify(d).length>400000)throw Error('양식 제목, 문항 수 또는 이미지 크기를 확인하세요.')
 const prev=new Map<string,Field>()
 for(const f of d.fields){
 if(!/^[a-zA-Z0-9-]+$/.test(f.id)||prev.has(f.id)||!kinds.includes(f.type)||!f.label.trim()||f.label.length>10000||f.max!==undefined&&(!Number.isInteger(f.max)||f.max<1||f.max>10000))throw Error('문항 내용과 글자 수를 확인하세요.')
 if(f.when&&!options(prev.get(f.when)||{} as Field).includes(f.equals||'')) throw Error('조건으로 사용할 이전 문항과 보기를 확인하세요.')
 if(f.type.includes('선택')&&options(f).length<2)throw Error('보기는 2개 이상 입력하세요.')
 if(f.type==='이미지'&&!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(f.image||''))throw Error('이미지를 넣어 주세요.')
 prev.set(f.id,f)
 }
 if(linked.includes(d.key)){
 for(const f of defaults.find(x=>x.key===d.key)!.fields.filter(x=>x.required||x.type==='동의')){
 const n=prev.get(f.id);if(!n||n.type!==f.type||n.when||n.required!==f.required||n.video)throw Error('연결된 필수 항목을 확인하세요.')
 }
 if(d.sign||d.hidden)throw Error('연결 양식은 삭제하거나 서명을 설정할 수 없습니다.')
 }
}
export function readAnswers(docs:Doc[],data:FormData){
 const a:Answers={}
 for(const d of docs) for(const f of d.fields){
 const k=fieldKey(d,f)
 if(!visible(d,a).includes(f)||['안내문','제목','이미지'].includes(f.type))continue
 const v=data.getAll(k).map(x=>String(x).trim()).filter(Boolean)
 if((f.required&&!v.length)||(f.type==='동의'&&(!v.length||f.required&&v[0]!=='동의'))||(f.type!=='복수 선택'&&v.length>1))throw Error('필수 응답을 확인해 주세요.')
 for(const x of v){
 if(f.type==='파일'){if(x.length>750000||!/^data:(application\/pdf|image\/(png|jpeg));base64,[a-zA-Z0-9+/=]+$/.test(x))throw Error('첨부파일을 확인하세요.')}
 else if(f.type.includes('선택')||f.type==='동의'){if(!options(f).includes(x))throw Error('보기 오류')}
 else if(x.length>(f.max||2000))throw Error('글자 수 초과')
 }
 a[k]=v
 }
 return a
}
