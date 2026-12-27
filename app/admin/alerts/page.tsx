import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import {templates} from './templates'
import './alerts.css'
import Dispatch from './Dispatch'
export const dynamic='force-dynamic'
export default async function Page(){
 if(!await admin())redirect('/admin')
 const {rows,error}=await templates()
 const items=Array.from(rows.values())
 return <Dispatch items={items} error={error}/>
}
