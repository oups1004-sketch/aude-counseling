import {ArrowUpRight,Mail,MessageCircle,Plus} from 'lucide-react'
import {contactEmail,kakaoChat,officePhone} from './office-contact'

export function SiteFooter(){
 return <footer className="audeBase">
  <div className="baseInner">
   <div className="baseTop">
    <a className="baseLogo" href="/">AUDE</a>
    <nav aria-label="이용 안내"><a href="/#support">고객지원</a><a href="/privacy"><strong>개인정보처리방침</strong></a><a href="/terms">서비스 이용약관</a></nav>
   </div>
   <div className="baseInfo" aria-label="사업자 정보">
    <div><div className="baseCompany"><b>아우데 심리상담센터</b><span>대표 노재인</span><span>사업자등록번호 296-94-02291</span></div>
    <div>사업장 소재지 · 충청북도 청주시 흥덕구 오송읍 오송생명5로 202</div></div>
    <div className="baseContact"><a href={'tel:'+officePhone.replaceAll('-','')}>{officePhone}</a><a href={'mailto:'+contactEmail}>{contactEmail}</a></div>
   </div>
   <small>© {new Date().getFullYear()} AUDE COUNSELING</small>
  </div>
 </footer>
}

export default function SiteSupport(){
 return <>
 <section id="support" aria-label="고객지원" className="audeHelp">
  <div className="helpInner">
   <div className="helpFaq">
    <h2>자주 묻는 질문</h2>
    <details><summary>신청하면 바로 예약되나요?<Plus/></summary><p>신청 후 센터와 일정을 조율해요. 유료 개인상담은 상담료 결제가 끝나면 예약이 확정됩니다.</p></details>
    <details><summary>사연을 보내면 개인상담도 신청되나요?<Plus/></summary><p>사연은 익명 콘텐츠용으로만 접수돼요. 개인상담은 <a href="#counseling">상담 안내</a>에서 따로 신청해 주세요.</p></details>
    <details><summary>사연을 보내면 답장을 받을 수 있나요?<Plus/></summary><p>이메일을 남겨 주시면 일부 사연에 답장을 드려요. 모든 사연에 답변드리기는 어렵습니다.</p></details>
   </div>
   <div className="helpWays">
    <h2>더 궁금한 점이 있으신가요?</h2>
    <p>문의 응대 시간　09:00–18:00</p>
    <a href={kakaoChat} target="_blank" rel="noreferrer"><MessageCircle/>카카오톡 문의<ArrowUpRight/></a>
    <a href={'mailto:'+contactEmail}><Mail/>이메일 문의<ArrowUpRight/></a>
   </div>
  </div>
 </section>
 <SiteFooter/>
 </>
}
