import Queue from '../members/Queue'
import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
export default async function Applications({searchParams}:{searchParams:Promise<{tab?:string;q?:string;request?:string;page?:string;error?:string}>}){
 if(!await admin())redirect('/admin')
 const q=await searchParams
 return <Queue tab={q.tab} q={q.q} request={q.request} error={q.error} page={Math.max(1,Math.min(10000,Math.floor(Number(q.page)||1)))}/>
}
