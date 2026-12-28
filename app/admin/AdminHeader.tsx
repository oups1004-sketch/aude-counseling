"use client";
import { usePathname,useRouter } from "next/navigation";
import {kakaoAdmin} from '../office-contact'
import {Count} from './members/Tabs'
import {forgetPeople} from "./PeopleSearch";
import { useEffect, useRef, useState } from "react";
import { clearJournalDrafts, clearOfficeData, notifyTabs, watchOfficeSession, officeFetch } from "./officeData";
import Link from "next/link";
import {
  Send, NotebookPen, MailOpen, House, MessagesSquare,
  Users,
  ClipboardList,
  UserRound,
  CalendarDays,
  Wallet,
  ChartLine,
  ArrowUpRight,
} from "lucide-react";

const sections = [
  { key: "home", href: "/admin", label: "홈", icon: House },
  {
    key: "calendar",
    href: "/admin/calendar",
    label: "일정 관리",
    icon: CalendarDays,
  },

  { key: "applications", href: "/admin/applications", label: "신청 관리", icon: ClipboardList },
  { key: "clients", href: "/admin/clients", label: "내담자", icon: UserRound },
  {
    key: "assessments",
    href: "/admin/assessments",
    label: "심리검사",
    icon: ChartLine,
  },
  { key: "finance", href: "/admin/finance", label: "수납·지출", icon: Wallet },
  { key:"stories",href:"/admin/stories",label:"사연 관리",icon:MailOpen },
  { key:"journal",href:"/admin/journal",label:"저널",icon:NotebookPen },
  { key: "members", href: "/admin/members", label: "회원", icon: Users },
  { key:"alerts",href:"/admin/alerts",label:"발송 관리",icon:Send },
] as const;

function canLeave() {
  if (document.querySelector("[data-office-busy=true]")) return false;
  return !document.querySelector("[data-office-dirty=true]") ||
    confirm("저장하지 않은 변경사항을 버리고 이동할까요?");
}

export default function AdminHeader() {
  const pathname = usePathname();
  const router=useRouter()
  const [pending,setPending]=useState("")
  useEffect(()=>{setPending("")},[pathname])
  useEffect(()=>{if(pending){const id=setTimeout(()=>setPending(""),4000);return ()=>clearTimeout(id)}},[pending])
  useEffect(()=>{window.addEventListener('pagehide',forgetPeople);return ()=>{forgetPeople();window.removeEventListener('pagehide',forgetPeople)}},[])
  useEffect(watchOfficeSession, []);

  const hoverTimer=useRef<number|undefined>(undefined)
  const warmed=useRef({href:'',at:0})
  function cancelWarm(){window.clearTimeout(hoverTimer.current)}
  useEffect(()=>cancelWarm,[pathname])
  function warm(href: string) {
    cancelWarm()
    if(pathname===href||document.hidden)return
    if(warmed.current.href===href&&Date.now()-warmed.current.at<1000)return
    warmed.current={href,at:Date.now()}
    router.prefetch(href)
    if (!document.querySelector(".adminDashboard, .officeHome, .casePage, .officeFrame .peopleSearch, .auOffice, .auForms.auPage, .letters")) return;
    const resources: Record<string,string[]> = {
      "/admin": ["submissions?view=home","operations","home-counts","member-applications"],
      "/admin/inbox": ["submissions?view=inbox","counseling-status"],
      "/admin/stories":["submissions?view=stories"],
      "/admin/calendar": ["operations","clients?view=schedule"],
      "/admin/finance": ["operations","clients?view=schedule"],
      "/admin/clients": ["clients"],
      "/admin/assessments": ["assessment-hub"],
    };
    for (const endpoint of resources[href] || []) {
      void officeFetch("/api/admin/" + endpoint).catch(() => {});
    }
  }
  return (
    <header className="officeNav" onClickCapture={event => {
      if ((event.target as Element).closest('a:not([target])') && !canLeave()) event.preventDefault();
    }}>
      <Link href="/admin" className="officeLogo">
        AUDE <span>Office</span>
      </Link>
      <nav aria-label="관리 메뉴">
        {sections.map(({ key, href, label, icon: Icon }) => (
          <Link
            key={key}
            onPointerEnter={event=>{
              cancelWarm()
              if(event.pointerType==='mouse')hoverTimer.current=window.setTimeout(()=>warm(href),85)
            }}
            onPointerLeave={cancelWarm}
            onFocus={()=>warm(href)}
            onTouchStart={()=>warm(href)}
            onClick={e=>{if(!e.defaultPrevented&&!e.metaKey&&!e.ctrlKey&&pathname!==href)setPending(href)}}
            data-pending={pending===href||undefined}
            href={href}
            aria-current={pathname === href || (key==="applications" && pathname==="/admin/inbox") ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={1.7} />
            {label}{key==="applications"&&<Count key={pathname}/>}
          </Link>
        ))}
        <a href={kakaoAdmin} target="_blank" rel="noopener noreferrer" aria-label="카카오톡 채널 관리자센터 (새 창)">
          <MessagesSquare size={19} strokeWidth={1.7}/>채널 관리자 <ArrowUpRight size={14}/>
        </a>
      </nav>
    </header>
  );
}


export function HomeActions() {
  async function onLogout() {
    if (!canLeave()) return;
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw Error();
      forgetPeople();clearOfficeData();clearJournalDrafts();
      notifyTabs("logout");
      window.location.replace("/admin");
    } catch {
      alert("로그아웃하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  return (
      <div className="homeActions">
        <Link href="/" target="_blank" rel="noopener noreferrer">
          홈페이지 보기 <ArrowUpRight size={15} />
        </Link>
        <button type="button" onClick={onLogout}>
          로그아웃
        </button>
      </div>
  );
}
