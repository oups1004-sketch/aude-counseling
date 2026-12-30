import {Suspense} from 'react'
import Directory from './Directory'
import {admin,validId} from '../../lib/tat'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import {redirect} from 'next/navigation'
import Desk from '../../account/Desk'
import Consent,{sessionPacket} from './Consent'

import {ageLabel} from '../members/Profile'
import '../members/profile.css'
import './clients.css'
export default async function Clients({searchParams}:{searchParams:Promise<{client?:string,tab?:string,error?:string,saved?:string}>}){
 if(!await admin())redirect('/admin')
 const {client,tab,error,saved}=await searchParams
 if(!client||!validId(client))return <Directory openAction={openCase}/>
 const [m]=await (await db('/rest/v1/aude_members?select=id,name,phone,email,delivery_email,gender,region,birth_date,case_no&linked_case=eq.'+client)).json()
 const packet=m?await sessionPacket(m.id):undefined
 return <Directory signature={m?(packet?.signed_at?'서명 완료':packet?'서명 대기':'미요청'):undefined} filesAction={m&&tab==='files'?readPapers.bind(null,client,error,saved,'files'):undefined} documentsAction={m?readPapers.bind(null,client,error,saved,'consent'):undefined} key={client} detail={client} initialTab={tab} member={m?.id} meta={m?[m.case_no,m.gender,ageLabel(m.birth_date),m.region]:[]}
 papersAction={m?readPapers.bind(null,client,error,saved,'requests'):undefined}/>
}
async function readPapers(client:string,error:string|undefined,saved:string|undefined,documents:string){
 'use server'
 if(!validId(client)||!await admin())redirect('/admin')
 const [m]=await (await db('/rest/v1/aude_members?select=id,name,phone,email,delivery_email,gender,region,birth_date,case_no&linked_case=eq.'+client)).json()
 if(!m)return <p>연결된 회원이 없습니다.</p>
 if(documents==='consent')return <Consent id={m.id} error={error}/>
 if(documents==='requests')return <Suspense fallback={<p>불러오는 중…</p>}><div className="auOffice casePapers"><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="registered"/></div></div></Suspense>
 return <Suspense fallback={<p>불러오는 중…</p>}><div className="auOffice casePapers"><div className="memberPreview"><Desk member={m} office error={error} saved={saved} section="papers"/></div></div></Suspense>
}

async function openCase(client:string,tab:string){
 'use server'
 if(typeof client!=='string'||!validId(client)||typeof tab!=='string')throw Error('Invalid case')
 return Clients({searchParams:Promise.resolve({client,tab})})
}
