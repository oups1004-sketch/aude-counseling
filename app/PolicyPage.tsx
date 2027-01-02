import type {ReactNode} from 'react'
import {SiteFooter} from './SiteSupport'
import './policy.css'

export default function PolicyPage({kind,children}:{kind:'privacy'|'terms';children:ReactNode}){
 const title=kind==='privacy'?'개인정보처리방침':'서비스 이용약관'
 return <><main className="audePolicy">
  <div className="audePolicyShell">
   <nav aria-label="정책 페이지" className="audePolicyNav">
    <a href="/">← 홈페이지</a>
    <div>
     <a href="/privacy" aria-current={kind==='privacy'?'page':undefined}>개인정보처리방침</a>
     <a href="/terms" aria-current={kind==='terms'?'page':undefined}>서비스 이용약관</a>
    </div>
   </nav>
   <header className="audePolicyHeading"><h1>{title}</h1><p>아우데 심리상담센터　·　시행일 2027년 1월 2일</p></header>
   <article className="audePolicyBody">{children}</article>
  </div>
 </main><SiteFooter/></>
}
export function PolicySection({title,children}:{title:string;children:ReactNode}){
 return <section className="audePolicySection"><h2>{title}</h2>{children}</section>
}
