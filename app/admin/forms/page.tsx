import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import {catalog,listPackets} from '../../forms/server'
import {supabaseAdminRequest as db} from '../../lib/supabase'
import Editor from './Editor'
import '../../forms/forms.css'
import './editor.css'
export default async function Page(){
 if(!await admin())redirect('/admin')
 const packets=await listPackets()
 const ids=Array.from(new Set(packets.map(p=>p.client_id)))
 const people:{id:string;name:string;case_no:string}[]=ids.length?await (await db('/rest/v1/aude_members?select=id,name,case_no&id=in.('+ids.join(',')+')')).json():[]
 const names=new Map(people.map(p=>[p.id,p.name+' · '+p.case_no]))
 return <main className="auForms auPage"><h1>서류 관리</h1>
 <Editor initial={await catalog()} packets={packets.map(p=>({...p,person:names.get(p.client_id)||"회원"}))}/></main>
}
