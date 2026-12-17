import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import {catalog,listPackets} from '../../forms/server'
import Editor from './Editor'
import '../../forms/forms.css'
export default async function Page(){
 if(!await admin())redirect('/admin')
 return <main className="auForms auPage"><a href="/admin/members">← 회원 관리</a><h1>서류 관리</h1>
 <Editor initial={await catalog()} packets={await listPackets()}/></main>
}
