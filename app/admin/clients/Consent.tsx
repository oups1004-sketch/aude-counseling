import {listPackets,send,cancel,packet} from '../../forms/server'
import Dispatch from '../../forms/Dispatch'
import {recipient} from '../../forms/delivery'

export async function sessionPacket(id:string){
 return (await listPackets(id)).filter(p=>p.titles.includes('개인심리상담')).sort((a,b)=>Number(!!b.signed_at)-Number(!!a.signed_at))[0]
}
const date=(value:string)=>new Date(value).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})
export default async function Consent({id,error}:{id:string;error?:string}){
 const p=await sessionPacket(id)
 const receipt=p?.signed_at?(await packet(p.id,id,true))?.receipt:null
 const url=p?'/forms?office=1&id='+p.id+'&member='+id:''
 const m=p&&!p.signed_at?await recipient(id).catch(()=>null):null
 return <div className="auOffice consentBody">
 {error&&<p role="alert">{error==='duplicate'?'이미 요청한 동의서가 있습니다.':error==='delivery'?'동의서는 등록되었지만 알림 접수 여부를 확인하지 못했습니다. 발송 내역을 확인해 주세요.':'요청을 처리하지 못했습니다.'}</p>}
 {!p?<form action={send.bind(null,id)}>
 <input type="hidden" name="forms" value="session"/><input type="hidden" name="mode" value="auto"/>
 <input type="hidden" name="video" value="1"/>
 <button className="consentPrimary">동의서 요청하기</button>
 </form>:<>
 <dl><dt>요청일</dt><dd>{date(p.created_at)}</dd>
 <dt>진행 상태</dt><dd><span className="signatureState" data-done={!!p.signed_at}>{p.signed_at?'서명 완료':'서명 대기'}</span></dd>
 {p.signed_at?<><dt>서명일</dt><dd>{new Date(p.signed_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}</dd><dt>서명자</dt><dd>{receipt?.name||'—'}</dd></>:<><dt>작성 위치</dt><dd>내 상담실 · 서류함</dd></>}</dl>
 {p.signed_at?<div className="consentLinks"><a target="_blank" rel="noopener" href={url}>동의서 열람</a><a target="_blank" rel="noopener" className="consentPrimary" href={url+'&print=1'}>PDF 저장</a></div>:<>
 <div className="consentLinks"><a target="_blank" rel="noopener" href={url}>동의서 미리보기 ↗</a></div>
 {p.delivery&&<small>{p.delivery.startsWith('알림 발송 확인 중 · ')?'알림 발송 확인 중':p.delivery}</small>}
 <div className="consentPending">{m?<Dispatch preferred={m.ready.kakao?'kakao':m.mode} name={m.name} docs={[]} ready={m.ready} action={send.bind(null,id)} retry={p.id}/>:<small>알림 설정을 불러오지 못했습니다.</small>}
 <details><summary aria-label="요청 관리">···</summary><form action={cancel.bind(null,id,p.id)}><button type="submit">동의서 요청 취소 확정</button></form></details></div>
 </>}
 </>}
 </div>
}

