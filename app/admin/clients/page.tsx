import Directory from './Directory'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {redirect} from 'next/navigation'
import Desk from '../../account/Desk'
import Preference from '../../forms/Preference'
import Panel from '../../forms/Panel'
import {ageLabel} from '../members/Profile'
import '../members/profile.css'
import './clients.css'
export default async function Clients({searchParams}:{searchParams:Promise<{client?:string,tab?:string,error?:string,saved?:string}>}){
 if(!await admin())redirect('/admin')
 const {client,tab,error,saved}=await searchParams
 if(!client||!validId(client))return <Directory/>
 const [m]=await (await db('/rest/v1/aude_members?select=id,name,phone,email,gender,region,birth_date,case_no&linked_case=eq.'+client)).json()
 const events:{body:string;sent_at:string}[]=m?await (await db('/rest/v1/member_preview_items?select=body,sent_at&kind=in.(request,booking,file)&client_id=eq.'+m.id+'&order=sent_at.desc')).json():[]
 const packets:{titles:string;created_at:string;signed_at:string}[]=m?await (await db('/rest/v1/aude_form_packets?select=titles,created_at,signed_at&cancelled_at=is.null&client_id=eq.'+m.id)).json():[]
 const history=[...events.map(e=>({date:e.sent_at,text:e.body})),...packets.flatMap(p=>[{date:p.created_at,text:'서류 요청 · '+p.titles},...(p.signed_at?[{date:p.signed_at,text:'제출 완료 · '+p.titles}]:[])])]
 return <Directory key={client} detail={client} initialTab={tab} member={m?.id} meta={m?[m.case_no,m.gender,ageLabel(m.birth_date),m.region].filter(Boolean).join(' · '):''} history={history}
 papers={m&&<div className="auOffice casePapers">{error&&<p role="alert">발송 정보를 확인해 주세요.</p>}<Preference id={m.id} office/><Panel office id={m.id}/><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="papers"/></div></div>}
 requests={m&&<div className="auOffice casePapers"><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="registered"/></div></div>}/>
}
