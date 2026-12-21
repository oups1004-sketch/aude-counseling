import {Suspense} from 'react'
import Directory from './Directory'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {redirect} from 'next/navigation'
import Desk from '../../account/Desk'
import {listPackets} from '../../forms/server'
import Panel from '../../forms/Panel'
import {ageLabel} from '../members/Profile'
import '../members/profile.css'
import './clients.css'
export default async function Clients({searchParams}:{searchParams:Promise<{client?:string,tab?:string,error?:string,saved?:string}>}){
 if(!await admin())redirect('/admin')
 const {client,tab,error,saved}=await searchParams
 if(!client||!validId(client))return <Directory openAction={openCase}/>
 const [m]=await (await db('/rest/v1/aude_members?select=id,name,phone,email,delivery_email,gender,region,birth_date,case_no&linked_case=eq.'+client)).json()
 const packet=m?(await listPackets(m.id)).filter(p=>p.titles.includes('개인심리상담')).sort((a,b)=>Number(!!b.signed_at)-Number(!!a.signed_at))[0]:undefined
 return <Directory signature={m?(packet?.signed_at?'서명 완료':packet?'서명 대기':'미요청'):undefined} documentsAction={m?readPapers.bind(null,client,error,saved,true):undefined} key={client} detail={client} initialTab={tab} member={m?.id} meta={m?[m.case_no,m.gender,ageLabel(m.birth_date),m.region]:[]}
 papersAction={m?readPapers.bind(null,client,error,saved,false):undefined}/>
}
async function readPapers(client:string,error:string|undefined,saved:string|undefined,documents:boolean){
 'use server'
 if(!validId(client)||!await admin())redirect('/admin')
 const [m]=await (await db('/rest/v1/aude_members?select=id,name,phone,email,delivery_email,gender,region,birth_date,case_no&linked_case=eq.'+client)).json()
 if(!m)return <p>연결된 회원이 없습니다.</p>
 if(!documents)return <Suspense fallback={<p>불러오는 중…</p>}><div className="auOffice casePapers"><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="registered"/></div></div></Suspense>
 return <Suspense fallback={<p>불러오는 중…</p>}><div className="auOffice casePapers">{error&&<p role="alert">{error==='duplicate'?'이미 요청하거나 서명한 상담 동의서가 있어요.':'발송 정보를 확인해 주세요.'}</p>}<Panel office id={m.id}/><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="papers"/></div></div></Suspense>
}

async function openCase(client:string,tab:string){
 'use server'
 if(typeof client!=='string'||!validId(client)||typeof tab!=='string')throw Error('Invalid case')
 return Clients({searchParams:Promise.resolve({client,tab})})
}
