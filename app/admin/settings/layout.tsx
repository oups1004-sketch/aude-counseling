import {admin} from '../../lib/tat'
import {redirect} from 'next/navigation'
export default async function Layout({children}:{children:React.ReactNode}){
 if(!await admin())redirect('/admin')
 return children
}
