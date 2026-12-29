import {regionValue} from '../account/regions'
import {contactEmail} from '../office-contact'
import {contactValue} from '../account/contact'
export const kinds=['안내문','제목','단답형','장문형','단일 선택','복수 선택','날짜','파일','동의','이미지']
export type Field={optionalHistory?:boolean;sensitive?:boolean;rich?:import('./Prose').Part[];id:string,label:string,type:string,choices?:string,required?:boolean,max?:number,when?:string,equals?:string,bold?:boolean,underline?:boolean,video?:boolean,image?:string}
export type Doc={key:string,rev:number,title:string,fields:Field[],sign:boolean,hidden?:boolean,group?:string}
export type Answers=Record<string,string[]>
export type Receipt={name:string,at:string,answers:Answers,ink:string,hash:string,member:string,ref:string}
export const linked=['counseling','assessment','privacy']
const note=(id:string,label:string,type='안내문',required=false):Field=>({id,label,type,required})
const doc=(key:string,title:string,fields:Field[],sign=false):Doc=>({key,title,fields,sign,rev:linked.includes(key)?2026123001:20261217})
const choose=(id:string,label:string,choices:string,multi=false,required=false):Field=>({...note(id,label,multi?'복수 선택':'단일 선택',required),choices})
const timing=[
 note('schedule','04  희망 일정','제목'),
 choose('days','가능한 요일','월|화|수|목|금|토|일|조율 가능',true,true),
 choose('time','가능한 시간대','오전|오후|저녁|조율 가능',true,true),
 note('specific','구체적인 시간이나 요청사항','단답형')]
const history=(id:string,label:string,detail:string)=>[
 {...choose(id,label,'있어요|없어요|상담 때 이야기할게요'),sensitive:true,optionalHistory:true},
 {...note(id+'Details',detail,'장문형'),when:id,equals:'있어요',sensitive:true,optionalHistory:true}]
const deliveryEmail:Field={...note('deliveryEmail','결과지 수신 이메일','단답형',true),max:254}
export const closeness=['매우 멂','다소 멂','보통','가까움','매우 가까움']
const basic=[
 note('about','03  나와 가족','제목'),
 note('region','거주지역','단답형',true),
 note('job','직업 또는 현재 하는 일','단답형',true),
 choose('marriage','현재 결혼 상태는 어떻게 되세요?','미혼|기혼|사실혼|별거|이혼|사별|기타|답변하지 않을래요',false,true),
 note('familyMembers','가족 구성원과 친밀도','장문형',true)
]
export const defaults:Doc[]=[
 doc('counseling','개인상담 신청서',[
 note('first','01  상담 주제','제목'),
 deliveryEmail,
 choose('topics','어떤 이야기를 나누고 싶으세요?','우울|불안|스트레스|자존감|대인관계|가족관계|연애·부부|진로·취업|학업|직장생활|감정조절|자기이해|상실|기타',true,true),
 note('reason','지금 상담을 신청하게 된 계기는 무엇인가요?','장문형',true),
 choose('duration','언제부터 고민이 이어졌나요?','한 달 이내|1~3개월|3~6개월|6개월~1년|1년 이상|잘 모르겠어요',false,true),
 {...note('level','요즘 느끼는 어려움의 정도 (0 편안함 ~ 10 매우 힘듦)','단답형'),sensitive:true,required:true},
 {...choose('impact','일상에서 영향을 받는 부분','수면|식사|집중|일·학업|관계|기타|특별히 없음',true),sensitive:true,required:true},
 note('second','02  상담에 바라는 점','제목'),
 note('goal','상담을 통해 어떤 변화가 있으면 좋을까요?','장문형',true),
 ...history('past','이전에 상담을 받아보셨나요?','언제, 어떤 주제로 받으셨나요? 도움이 된 점도 알려주세요.'),
 ...history('care','정신건강의학과 진료를 받은 적이 있나요?','상담에 참고할 진료 경험이나 복용 중인 약이 있다면 적어 주세요.'),
 ...basic,...timing]),
 doc('assessment','심리검사 신청서',[
 note('first','01  검사 목적','제목'),
 deliveryEmail,
 choose('topics','무엇을 알아보고 싶으세요?','성격·기질|정서 상태|대인관계|진로·적성|스트레스|자기이해|기타',true,true),
 note('reason','검사를 통해 꼭 확인하고 싶은 점이 있나요?','장문형',true),
 note('second','02  결과 활용','제목'),
 choose('use','결과를 어디에 활용할 예정인가요?','개인 참고|상담 연계|기관 제출|아직 미정',false,true),
 {...note('institution','제출처와 필요한 서류, 기한','단답형'),when:'use',equals:'기관 제출'},
 {...note('notice','제출용 서류 발급 가능 여부는 결제 전에 확인해 주세요.'),when:'use',equals:'기관 제출'},
 ...history('past','이전에 심리검사를 받아보셨나요?','검사명과 시기, 기억에 남는 결과를 적어 주세요.'),
 ...basic,...timing]),
 doc('privacy','개인정보 및 민감정보 수집·이용 동의서',[
 note('personal','개인정보 수집·이용','제목'),
 note('info','거주지역(필수, 시·도 및 시·군·구)은 지역별 상담 안내와 대면상담 장소 협의, 필요 시 지역 지원기관 안내에 이용합니다. 회원정보에 반영된 거주지역은 탈퇴 시까지 보관합니다. 이름, 연락처, 이메일, 연령대, 직업, 신청 항목, 희망 일정, 작성한 답변(결혼 상태(답변 유보 가능), 가족관계와 친밀도 포함)을 신청 내용 확인, 일정 조율, 연락, 심리검사 결과지 및 상담 자료 발송에 이용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 예약이 확정되면 상담·검사 기록으로 관리할 항목과 보유기간을 별도로 안내하고 동의를 받습니다. 동의를 거부할 수 있으나 거부 시 온라인 신청서를 제출할 수 없습니다.'),
 note('consent','개인정보 수집·이용에 동의합니다.','동의',true),
 note('health','민감정보 수집·이용','제목'),
 note('healthInfo','상담·심리검사 신청 사유와 현재 심리 상태에 포함된 건강정보를 신청 검토 및 적합한 상담·검사 준비에 이용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 예약이 확정되면 상담·검사 기록으로 관리할 항목과 보유기간을 별도로 안내하고 동의를 받습니다. 동의를 거부할 수 있으며, 거부 시 이 온라인 신청서를 제출할 수 없습니다. 일반 문의는 '+contactEmail+'으로 가능합니다.'),
 note('sensitiveConsent','상담·검사에 필요한 민감정보 수집·이용에 동의합니다.','동의',true),
 note('historyInfo','상담·검사·진료 경험과 복약 정보를 상담·검사 준비에 사용합니다. 미확정 신청은 접수일부터 최대 3개월간 보관하며 목적 달성 시 지체 없이 파기합니다. 예약이 확정되면 상담·검사 기록으로 관리할 항목과 보유기간을 별도로 안내하고 동의를 받습니다. 동의하지 않아도 신청할 수 있습니다.'),
 choose('historyConsent','상담·검사·진료 이력 수집에 동의합니다.','동의|미동의')]),
 {...doc('session','개인심리상담 동의서',[
 note('brand','아우데 심리상담센터 | AUDE'),
 note('purpose','제1조. 상담의 목적','제목'),
 note('intro','심리상담은 자신의 감정과 생각, 행동 및 관계를 이해하고, 자신에게 맞는 삶의 방향을 찾아가는 과정입니다.'),
 note('goals','상담자와 내담자는 상호 존중을 바탕으로 상담 목표를 함께 설정하며, 내담자의 상황과 필요에 따라 상담의 방향을 조정할 수 있습니다.'),
 note('limits','상담 과정에서 심리적 불편감이 일시적으로 증가할 수 있으며, 상담의 결과는 개인의 특성과 상황에 따라 달라질 수 있습니다.'),
 note('method','제2조. 상담 진행 방식','제목'),
 note('list-method',[
 '개인심리상담은 1회기 60분을 기준으로 진행합니다.',
 '상담은 Google Meet을 이용한 비대면 화상상담을 원칙으로 합니다.',
 '대면상담을 희망하시면 개별 문의를 통해 진행 여부를 협의할 수 있습니다. 사생활 보호와 접근성, 안전성을 고려해 독립된 상담 공간이나 대여 가능한 상담실 등을 함께 선정합니다. 장소와 추가 비용은 결제 전에 협의합니다.',
 '상담의 빈도와 기간은 상담자와 내담자가 협의하여 결정합니다.'
 ].join('\n')),
 note('rights','제3조. 내담자의 권리','제목'),
 note('list-rights',[
 '상담의 목적과 방법, 비용 및 진행 과정에 대해 충분한 설명을 받을 권리',
 '상담 과정에서 자신의 의견을 자유롭게 표현할 권리',
 '답변하기 어려운 질문에 대해 답변을 거부할 권리',
 '상담의 변경, 중단 또는 종결을 요청할 권리',
 '자신의 개인정보와 상담 내용을 보호받을 권리'
 ].join('\n')),
 note('confidential','제4조. 비밀보장 및 예외','제목'),
 note('protection','상담 과정에서 알게 된 내담자의 개인정보와 상담 내용은 비밀로 보호되며, 내담자의 동의 없이 외부에 공개하지 않습니다.'),
 note('exceptions','다만, 다음과 같은 경우에는 관련 법령과 상담 윤리규정에 따라 필요한 범위 내에서 정보가 제공될 수 있습니다.'),
 note('list-exceptions',[
 '내담자 또는 타인의 생명과 안전에 중대한 위험이 있는 경우',
 '아동학대 등 법령에 따른 신고 의무가 발생하는 경우',
 '법령에 따라 정보 제공이 요구되는 경우'
 ].join('\n')),
 note('explanation','이러한 상황에서는 가능한 범위 내에서 내담자에게 관련 내용을 설명합니다.'),
 note('records','제5조. 상담기록 및 자료 관리','제목'),
 note('recordPurpose','상담자는 상담의 연속성과 전문적인 상담 서비스 제공을 위해 필요한 상담기록을 작성하고 관리합니다.'),
 note('list-records',[
 '상담기록은 상담 종결일로부터 3년간 안전하게 보관한 후 파기합니다.',
 '상담 과정에서 녹음 및 녹화를 실시하지 않습니다.',
 '상담기록은 접근 권한을 제한하여 관리하며, 보관기간이 종료되면 복구할 수 없는 방법으로 파기합니다.'
 ].join('\n')),
 note('remote','제6조. 비대면 상담 시 유의사항','제목'),
 note('list-remote',[
 '내담자와 상담자는 사생활이 보호되고 상담에 집중할 수 있는 환경에서 상담에 참여합니다.',
 '상담 중에는 녹음, 녹화 및 화면 촬영을 하지 않습니다.',
 '인터넷 연결이나 기기 문제로 상담 진행이 어려운 경우, 상호 협의하여 상담을 재개하거나 일정을 조정합니다.',
 '비대면 심리상담은 응급상황에 대한 즉각적인 대응에 한계가 있습니다. 긴급한 위기상황에서는 적절한 응급지원기관이나 의료기관의 도움을 받아야 합니다.'
 ].join('\n')),
 note('booking','제7조. 예약 및 취소·환불','제목'),
 note('payment','상담 예약은 일정을 협의한 후 상담료 결제가 완료되면 확정됩니다. 예약 취소 시 아래 기준에 따라 환불합니다.'),
 note('refundTable',[
 '취소 시점 및 사유 | 환불 기준',
 '상담 시작 2시간 전까지 취소 | 100% 환불',
 '상담 시작까지 2시간 미만 남았을 때 취소 | 70% 환불',
 '사전 연락 없이 불참(노쇼) | 50% 환불',
 '센터의 사정으로 인한 취소 | 100% 환불'
 ].join('\n')),
 note('list-refund',[
 '사전 연락 없이 상담 시작 후 20분이 경과할 때까지 참석하지 않은 경우 불참으로 처리할 수 있습니다.',
 '내담자의 지각으로 상담 시작이 늦어져도 상담은 예정된 종료 시각에 종료됩니다.',
 '질병, 사고 등 불가피한 사유로 상담에 참여하기 어려운 경우, 해당 사유를 확인할 수 있는 증빙자료를 제출하면 해당 회기의 상담료를 전액 환불합니다.',
 '여러 회기의 상담료를 결제한 경우, 취소 및 환불 기준은 해당 예약 회기에 적용합니다.',
 '관계 법령에 따른 청약철회 및 환불에 관한 권리가 본 기준에 우선합니다.'
 ].join('\n')),
 note('contact','제8조. 상담 외 연락','제목'),
 note('channels','일정 변경, 예약, 결제 등 행정 문의는 아우데 심리상담센터의 공식 연락 채널을 이용해 주세요.'),
 note('list-contact','카카오톡 채널 · 문자 · 전화 070-4507-1330\n문의 응대 시간 09:00 ~ 18:00'),
 note('hours','응대 시간 외에 접수된 문의는 다음 응대 시간에 순차적으로 답변드립니다. 공식 연락 채널은 실시간 심리상담이나 긴급 위기 대응을 목적으로 운영되지 않습니다.'),
 note('end','제9조. 상담의 중단 및 종결','제목'),
 note('stop','내담자는 자신의 의사에 따라 상담을 중단하거나 종결할 수 있습니다.'),
 note('referral','상담자는 내담자의 상황과 상담의 진행 정도를 고려하여 상담의 종결 또는 다른 전문기관으로의 연계를 제안할 수 있습니다.'),
 note('g','본인은 위 내용을 충분히 확인하였으며, 상담의 목적과 진행 방식, 비밀보장 및 그 한계, 예약 및 환불 기준을 이해하고 자발적으로 개인심리상담에 참여하는 데 동의합니다.','동의',true)
 ],true),rev:2026123001},
]
export const options=(f:Field)=>f.type==='동의'?['동의','미동의']:(f.choices||'').split('|').map(s=>s.trim()).filter(Boolean)
export const fieldKey=(d:Doc,f:Field)=>d.key+':'+f.id
export function visible(d:Doc,a:Answers){
 const shown=new Set<string>()
 return d.fields.filter(f=>{
 if(f.optionalHistory&&a['privacy:historyConsent']?.[0]!=='동의')return false
 if(f.sensitive&&a['privacy:sensitiveConsent']?.[0]!=='동의')return false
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
 const base=defaults.find(x=>x.key===d.key)!
 const template=d.key==='assessment'&&prev.has('callback')?forService(base,'맞춤형 검사'):base
 for(const f of template.fields.filter(x=>x.required||x.type==='동의')){
 const n=prev.get(f.id);if(!n||n.type!==f.type||n.when||n.required!==f.required||n.video)throw Error('연결된 필수 항목을 확인하세요.')
 }
 if(d.sign||d.hidden)throw Error('연결 양식은 삭제하거나 서명을 설정할 수 없습니다.')
 }
}
export function readAnswers(docs:Doc[],data:FormData){
 const a:Answers={}
 for(const d of [...docs.filter(x=>x.key==="privacy"),...docs.filter(x=>x.key!=="privacy")]) for(const f of d.fields){
 const k=fieldKey(d,f)
 if(!visible(d,a).includes(f)||['안내문','제목','이미지'].includes(f.type))continue
 if(f.id==='familyMembers'&&linked.includes(d.key)){
  const keys=data.getAll(k+'.index').map(String)
  const relations=data.getAll(k+'.relation').map(v=>String(v).trim())
  if(keys.length!==relations.length||new Set(keys).size!==keys.length)throw Error('가족 구성원을 확인해 주세요.')
  if(f.required&&!keys.length)throw Error('가족 구성원의 관계와 친밀도를 입력해 주세요.')
  a[k]=keys.map((key,i)=>{
   const levels=data.getAll(k+'.level.'+key).map(String)
   if(!/^\d+$/.test(key)||!relations[i]||relations[i].length>24||/[\r\n]/.test(relations[i])||levels.length!==1||!closeness.includes(levels[0]))throw Error('가족 관계와 친밀도를 확인해 주세요.')
   return relations[i]+' · '+levels[0]
  })
  continue
 }
 const v=data.getAll(k).map(x=>String(x).trim()).filter(Boolean)
 if(f.id==='region'&&linked.includes(d.key)){const region=regionValue(data);if(f.required&&!region)throw Error('거주지역을 선택해 주세요.');a[k]=region?[region]:[];continue}
 if(f.id==='job'&&linked.includes(d.key)&&/^상담 때 이야기하고 싶어요[.]?$/.test(v[0]||''))throw Error('직업 또는 현재 하는 일을 입력해 주세요.')
 if((f.required&&!v.length)||(f.type==='동의'&&(!v.length||f.required&&v[0]!=='동의'))||(f.type!=='복수 선택'&&v.length>1))throw Error('필수 응답을 확인해 주세요.')
 if(f.id==='deliveryEmail'&&linked.includes(d.key)&&!contactValue('email',v[0]))throw Error('이메일 주소를 확인해 주세요.')
 for(const x of v){
 if(f.sensitive&&f.id==='level'&&!/^(10|[0-9])$/.test(x))throw Error('점수 오류')
 if(f.type==='파일'){if(x.length>750000||!/^data:(application\/pdf|image\/(png|jpeg));base64,[a-zA-Z0-9+/=]+$/.test(x))throw Error('첨부파일을 확인하세요.')}
 else if(f.type.includes('선택')||f.type==='동의'){if(!options(f).includes(x))throw Error('보기 오류')}
 else if(x.length>(f.max||2000))throw Error('글자 수 초과')
 }
 a[k]=v
 }
 return a
}


export function forService(d:Doc,service:string):Doc{
 if(d.key!=='assessment'||service!=='맞춤형 검사')return d
 return {...d,fields:d.fields.flatMap(f=>f.id==='topics'?[]:f.id==='reason'?[
 note('reason','요즘 어떤 어려움을 겪고 계신가요?','장문형',true),
 note('goal','검사를 통해 어떤 점을 알아보고 싶으세요?','장문형',true),
 note('callback','상담자가 작성하신 내용을 검토한 뒤 전화 또는 문자로 연락드립니다.')
 ]:[f])}
}
