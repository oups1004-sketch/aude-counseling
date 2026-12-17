import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import Threads from './Threads'
import '../../account/account.css'
import './messages.css'
export default async function Page({searchParams}:{searchParams:Promise<{member?:string}>}){
 if(!await admin())redirect('/admin')
 return <Threads selected={(await searchParams).member}/>
}
