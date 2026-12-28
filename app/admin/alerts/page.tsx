import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
import './alerts.css'
import Dispatch from './Dispatch'
export const dynamic='force-dynamic'
export default async function Page(){
 if(!await admin())redirect('/admin')
 return <Dispatch/>
}
