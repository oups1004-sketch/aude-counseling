import Link from 'next/link'
import './settings.css'
export default function SettingsTabs({system=false,children}:{system?:boolean;children?:React.ReactNode}){
 return <>
 <div className="auTitle"><h1>설정</h1>{children}</div>
 <nav className="auTabs" aria-label="설정 메뉴">
 <Link href="/admin/settings" prefetch={false} aria-current={!system?'page':undefined}>일반 설정</Link>
 <Link href="/admin/system" prefetch={false} aria-current={system?'page':undefined}>시스템 현황</Link>
 </nav></>
}
