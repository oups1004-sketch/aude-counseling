"use client";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, FlaskConical, LogOut, UserRound, X } from "lucide-react";
import "./director.css";

type TestState = { id?: string; mask?: string; message: string };
export default function DirectorMenu({ logout }: { logout: () => void }) {
  const [name, setName] = useState("센터장");
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(true);
  const [state, setState] = useState<TestState>({message:""});
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    try { setName(localStorage.getItem("aude:directorName") || "센터장"); } catch {}
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);
  async function check(key?: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/test-account", key === undefined ? {cache:"no-store"} : {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({key,id:state.id,confirm:true})
      });
      const result = await res.json();
      setState({...result,message:result.message || "다시 로그인해 주세요."});
    } catch { setState({message:"연결을 확인하고 다시 열어 주세요."}); }
    finally { setBusy(false); }
  }
  function show(personal: boolean) {
    setOpen(false);
    setProfile(personal);
    if (!personal) { setState({message:"조회 중…"}); void check(); }
    dialog.current?.showModal();
  }
  return <div ref={root} className="director" onKeyDown={e=>{
    if(e.key==="Escape" && open){setOpen(false);trigger.current?.focus();}
  }}>
    <button ref={trigger} aria-label="관리자 메뉴" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <b>{name.slice(0,1)}</b><span>{name}{name!=="센터장" && <small>센터장</small>}</span><ChevronDown size={14}/>
    </button>
    {open && <div className="directorList">
      <button onClick={()=>show(true)}><UserRound/>내 프로필</button>
      <button disabled={busy} onClick={()=>show(false)}><FlaskConical/>테스트 계정 관리</button>
      <button onClick={logout}><LogOut/>로그아웃</button>
    </div>}
    <dialog ref={dialog} aria-labelledby="directorTitle" onClose={()=>{dialog.current?.querySelector("form")?.reset();trigger.current?.focus();}}>
      <div><strong id="directorTitle">{profile?"내 프로필":"테스트 계정 관리"}</strong>
        <button aria-label="닫기" onClick={()=>dialog.current?.close()}><X/></button></div>
      {profile ? <form key={name} onSubmit={e=>{
        e.preventDefault();
        const value=String(new FormData(e.currentTarget).get("name")||"").trim();
        if(!value)return;
        try {localStorage.setItem("aude:directorName",value);} catch {alert("브라우저 저장을 허용해 주세요.");return;}
        setName(value);dialog.current?.close();
      }}>
        <label>표시 이름<input name="name" required maxLength={12} defaultValue={name}/></label>
        <p>직책은 센터장이며 표시 이름은 이 브라우저에만 저장됩니다.</p>
        <button className="save">저장</button>
      </form> : <>
        <p role="status">{state.mask} {state.message}</p>
        {state.id && <form onSubmit={e=>{
          e.preventDefault();
          if(busy)return;
          const key=String(new FormData(e.currentTarget).get("key"));
          e.currentTarget.reset();
          void check(key);
        }}>
          <p>지정된 번호의 실제 테스트 회원을 초기화합니다. 이메일은 상관없이 동일 번호로 다시 가입할 수 있습니다. 미리보기 계정은 유지됩니다. 신청·예약·결제·서류 기록과 예정된 예약 알림은 남습니다.</p>
          <label>센터장 확인 키<input type="password" autoComplete="off" name="key" required/></label>
          <label><input type="checkbox" required/> 테스트 전용 계정임을 확인했습니다.</label>
          <button disabled={busy} className="reset">{busy?"처리 중…":"계정 초기화"}</button>
        </form>}
        <p>실제 휴대전화 인증은 오피스에 로그인하지 않은 시크릿 창에서 진행해 주세요.</p>
      </>}
    </dialog>
  </div>;
}
