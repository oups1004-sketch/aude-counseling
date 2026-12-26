"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CalendarDays, Copy, LockKeyhole, MessagesSquare, Send } from "lucide-react";
import {listen} from './signal'
import RoomLogin from "./RoomLogin";
import "./room.css";

type Message = {details?:{ext?:string};
  id: string;
  body: string;
  sender: "office" | "client";
  sent_at: string;
  seen: boolean;
};
type RoomData = {signal?:string;
  state: "closed" | "pending" | "open";
  key: string;
  expires?: string;
  configured: boolean;
  hasMore: boolean;
  messages: Message[];
  schedule: { startAt: string; kind: string; duration: number }[];
};
const day=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long'})
const clock=new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit"})
const display = (date: string) =>
  new Date(date).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month:"long",day:"numeric",weekday:"short",
    hour: "2-digit",
    minute: "2-digit",
  });
class AccessError extends Error {}
export async function roomRequest(
  action: string,
  clientId?: string,
  fields: object = {},
) {
  const response = await fetch("/api/room", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      scope: clientId ? "office" : "client",
      clientId,
      ...fields,
    }),
  });
  const result = await response.json();
  if (response.status === 401) throw new AccessError(result.error);
  if (!response.ok) throw Error(result.error);
  return result;
}

export default function Room({
  memberId,
  clientId,
  active=true,
  onDirty,
}: {
  active?:boolean;
  memberId?: string;
  clientId?: string;
  onDirty?: (dirty: boolean) => void;
}) {
  const [data, setData] = useState<RoomData>();
  const [login, setLogin] = useState(false);
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [reminding,setReminding]=useState(false)
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  type Outgoing={id:string;key:string;body:string;failed?:boolean}
  const [out,setOut]=useState<Outgoing>()
  const sending=useRef(false)
  const refreshAfterPage=useRef(false)
  const composer=useRef<HTMLTextAreaElement>(null)
  const thread = useRef("");
  const sequence = useRef(0);
  const lastSeenBubble = useRef<{thread:string;id?:string}|undefined>(undefined)
  const feed = useRef<HTMLDivElement>(null);
  const request = useCallback((action:string, target?:string, fields:object={}) =>
    roomRequest(action,target,memberId ? {...fields,preview:true,memberId} : fields),[memberId]);
  const staff = !!clientId;
  const mine = staff ? "office" : "client";
  const anchor = useRef<number | null>(null);
  const paging = useRef(false);
  async function older() {
    if (!data?.hasMore || !data.messages.length || paging.current || busy)
      return;
    paging.current = true;
    const version = ++sequence.current;
    const { id, sent_at } = data.messages[0];
    try {
      const page: RoomData = await request("read", clientId, {
        before: { id, sent_at },
      });
      if (sequence.current !== version || page.key !== data.key) return;
      anchor.current = feed.current
        ? feed.current.scrollHeight - feed.current.scrollTop
        : null;
      setData({
        ...data,
        hasMore: page.hasMore,
        messages: [...page.messages, ...data.messages],
      });
    } catch (e) {
      if (e instanceof AccessError) {
        setData(undefined);setOut(undefined);
        setLogin(!clientId);
      }
      setError("이전 대화를 불러오지 못했습니다.");
    } finally {
      paging.current = false;
      if(refreshAfterPage.current){refreshAfterPage.current=false;void read()}
    }
  }
  const read = useCallback(async () => {
    if (paging.current){refreshAfterPage.current=true;return}
    const version = ++sequence.current;
    try {
      const value: RoomData = await request("read", clientId);
      if (version !== sequence.current) return;
      if (thread.current && thread.current !== value.key) {
        setDraft("");
        setOut(undefined);
      }
      thread.current = value.key;
      setOut(old=>old&&value.messages.some(m=>m.id===old.id)?undefined:old)
      setData((previous) => {
        if (!previous || previous.key !== value.key || !value.messages.length)
          return value;
        const split = previous.messages.findIndex(
          (m) => m.id === value.messages[0].id,
        );
        if (split <= 0) return value;
        return {
          ...value,
          hasMore: previous.hasMore,
          messages: [...previous.messages.slice(0, split), ...value.messages],
        };
      });
      setLogin(false);
      setError("");
    } catch (e) {
      if (version !== sequence.current) return;
      if (e instanceof AccessError) {
        setData(undefined);setOut(undefined);
        setInvite("");
        setDraft("");
        if (!clientId) {
          setLogin(true);
          return;
        }
      }
      setError("상담실을 불러오지 못했습니다. 다시 접속해 주세요.");
    }
  }, [clientId,request]);
  useEffect(() => {
    if(!active)return;
    void read();
    return () => {
      sequence.current++;
    };
  }, [read,active]);
  useEffect(() => {
    if (!active || !data || login || busy) return;
    const refresh = () => {
      if (!document.hidden) void read();
    };
    const timer = setInterval(refresh, 10000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [read, login, busy, !!data,active]);
  useEffect(()=>{
    if(!active||!data?.signal||login)return
    return listen(data.signal,()=>{if(!document.hidden)void read()})
  },[data?.signal,login,read,active]);
  useEffect(() => {
    onDirty?.(!!draft || busy || !!out);
  }, [draft, busy, onDirty,out]);
  useEffect(() => {
    const last=data?.messages.at(-1)
    const previous=lastSeenBubble.current
    lastSeenBubble.current=data?{thread:data.key,id:last?.id}:undefined
    if(!memberId||!data||!last||last.sender===mine||previous?.thread!==data.key||
       previous.id===last.id||anchor.current!==null||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    feed.current?.querySelector('[data-latest]')?.animate(
      [{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],
      {duration:165,easing:'ease-out'}
    )
  },[data?.key,data?.messages,memberId,mine])
  useEffect(() => {
    const node = feed.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [data?.key]);
  useEffect(() => {
    const node = feed.current;
    if (!node) return;
    if (anchor.current !== null) {
      node.scrollTop = node.scrollHeight - anchor.current;
      anchor.current = null;
    } else if (
      out || node.scrollHeight - node.scrollTop - node.clientHeight < 160 ||
      data?.messages.at(-1)?.sender === mine
    ) {
      node.scrollTop = node.scrollHeight;
    }
  }, [data?.messages.at(-1)?.id, data?.messages[0]?.id,out?.id]);
  async function send(item:Outgoing){
    if(sending.current||busy||!data||data.key!==item.key)return
    sending.current=true
    setBusy(true)
    setOut({...item,failed:false})
    setError("")
    if(!item.failed){setDraft("")}
    composer.current?.focus({preventScroll:true})
    try{
      const response=await request("send",clientId,{id:item.id,key:item.key,body:item.body})
      if(thread.current!==item.key)return
      const saved:Message|undefined=response.message
      if(saved&&saved.id===item.id){
        setData(old=>!old||old.key!==item.key||old.messages.some(m=>m.id===saved.id)?old:{...old,messages:[...old.messages,saved]})
      }
      setOut(undefined)
      void read()
    }catch(e){
      if(e instanceof AccessError){setOut(undefined);await read()}
      else if(thread.current===item.key){
        setOut(old=>old?.id===item.id?{...item,failed:true}:old)
        void read()
      }
    }finally{sending.current=false;setBusy(false)}
  }
  async function perform(action: string, fields: object = {}) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    sequence.current++;
    try {
      const result = await request(action, clientId, fields);
      if (action === "exit") {
        window.location.replace("/room");
        return;
      }
      if (action === "setup")
        setNotice("저장했습니다. 다음에는 아이디와 비밀번호로 로그인하세요.");
      if (action === "invite") setInvite(result.code.match(/.{4}/g).join("-"));
      if (action === "revoke") {
        setInvite("");
        setDraft("");
      }
      await read();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했습니다.");
      if (e instanceof AccessError && action !== "enter") await read();
    } finally {
      setBusy(false);
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("복사했습니다.");
    } catch {
      setNotice("복사할 내용을 직접 선택해 주세요.");
    }
  }
  const unread =
    data?.messages.filter((m) => m.sender === (staff?"client":"office") && !m.seen) || [];
  const reading=useRef(false)
  useEffect(()=>{
    if(!active||!memberId||!unread.length||!feed.current)return
    const pending=unread
    const node=feed.current
    function mark(){
      if(document.hidden||reading.current||!node?.getClientRects().length)return
      const rect=node.getBoundingClientRect()
      if(rect.bottom<=0||rect.top>=innerHeight)return
      const visible=new Set(Array.from(node.querySelectorAll<HTMLElement>("[data-message]")).filter(el=>{const b=el.getBoundingClientRect();return b.bottom>Math.max(rect.top,0)&&b.top<Math.min(innerHeight,rect.bottom)}).map(el=>el.dataset.message))
      const ids=pending.filter(m=>visible.has(m.id)).slice(-100).map(m=>m.id)
      if(!ids.length)return
      reading.current=true
      request('seen',clientId,{ids}).then(()=>{
        setData(d=>d&&({...d,messages:d.messages.map(m=>ids.includes(m.id)?{...m,seen:true}:m)}))
        window.dispatchEvent(new Event('aude:chatCount'))
      }).catch(()=>{}).finally(()=>{reading.current=false})
    }
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))mark()})
    observer.observe(node)
    node.querySelectorAll("[data-message]").forEach(el=>observer.observe(el))
    document.addEventListener('visibilitychange',mark)
    return()=>{observer.disconnect();document.removeEventListener('visibilitychange',mark)}
  },[active,data,clientId,memberId,request])
  return (
    <section className="audeRoom">
      <div className="roomHeading">
        <h2>
          <MessagesSquare size={21} />
          {memberId ? "1:1 대화" : staff ? "내담자 상담실" : "나의 상담실"}
        </h2>
        {!memberId && !staff && data && (
          <button disabled={busy} onClick={() => perform("exit")}>
            로그아웃
          </button>
        )}
      </div>
        {staff && memberId && data?.state==="open" && data.messages.some(m=>m.sender==="office"&&!m.seen) && (
          <div style={{display:"flex",justifyContent:"flex-end",padding:"5px 12px"}}><button type="button" disabled={reminding||busy} style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:13,fontWeight:650,padding:"8px 14px",minHeight:38,whiteSpace:"nowrap",borderRadius:20,background:"#e5efff",border:"1px solid #a6c5fa",color:"#194fa8",boxShadow:"0 2px 4px #194fa810"}} onClick={async()=>{
            setReminding(true)
            setNotice("")
            try{
              const target={key:data.key}
              const check=await request("remind",clientId,target)
              if(!check.proof||!window.confirm(check.preview))return
              await request("remind",clientId,{...target,proof:check.proof})
              setNotice("문자 발송을 접수했어요.")
            }catch(e){setNotice(e instanceof Error?e.message:"발송 내역을 확인해 주세요.")}
            finally{setReminding(false)}
          }}><Bell size={16} aria-hidden="true"/>{reminding?"확인 중…":"알림 다시 보내기"}</button></div>
        )}
      {login && memberId ? <p>다시 로그인해 주세요.</p> : login && !staff ? (
        <RoomLogin setup={false} busy={busy} perform={perform} />
      ) : !data && !error ? (
        <p>상담실 확인 중…</p>
      ) : null}
      {data && !staff && !data.configured && (
        <RoomLogin setup busy={busy} perform={perform} />
      )}
      {data && staff && !memberId && (
        <>
          <p>
            {data.configured
              ? "로그인 설정 완료 · 재초대 없이 이용 가능"
              : data.state === "closed"
                ? "이용 중인 초대 또는 접속이 없습니다."
                : (data.state === "pending" ? "입장 대기" : "이용 가능") +
                  " · " +
                  display(data.expires!) +
                  "까지"}
          </p>
          <div className="roomActions">
            <button
              disabled={busy}
              onClick={() => {
                if (
                  data.state === "closed" ||
                  confirm(
                    "본인 확인을 마쳤나요? 기존 아이디와 비밀번호, 접속을 초기화하고 코드를 재발급합니다. 대화는 유지됩니다.",
                  )
                )
                  void perform("invite");
              }}
            >
              입장 코드 {data.state === "closed" ? "발급" : "재발급"}
            </button>
            {data.state !== "closed" && (
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "로그인 정보를 초기화하고 재초대 전까지 접속을 차단할까요? 대화 기록은 유지됩니다.",
                    )
                  )
                    void perform("revoke");
                }}
              >
                접속 해제
              </button>
            )}
          </div>
          {invite && data.state === "pending" && (
            <div className="roomInvite">
              <p>
                본인 확인 후 전달하세요. 코드는 발급 후 24시간 이내 한 번만
                사용할 수 있으며 창을 닫으면 다시 볼 수 없습니다.
              </p>
              <code>{invite}</code>
              <button onClick={() => copy(window.location.origin + "/room")}>
                <Copy size={14} /> 주소 복사
              </button>
              <button onClick={() => copy(invite)}>코드 복사</button>
            </div>
          )}
          {unread.length > 0 && (
            <button
              disabled={busy}
              onClick={() =>
                perform("seen", { ids: unread.slice(-100).map((m) => m.id) })
              }
            >
              메시지 {Math.min(100, unread.length)}건 읽음 처리
            </button>
          )}
        </>
      )}
      {data && !staff && !memberId && (
        <>
          <h3>
            <CalendarDays size={18} />
            예약 일정 · 한국 시간
          </h3>
          {data.schedule.length ? (
            data.schedule.map((s, i) => (
              <div className="roomDate" key={i}>
                <strong>{display(s.startAt)}</strong>
                <span>
                  {s.kind} · {s.duration || 60}분
                </span>
              </div>
            ))
          ) : (
            <p>예정된 상담이 없습니다.</p>
          )}
        </>
      )}
      {data && (
        <>
          {memberId && !staff && <div style={{display:"flex",alignItems:"flex-start",gap:7,color:"#526353",background:"#f3f6f1",padding:"10px 12px",borderRadius:10,fontSize:13,lineHeight:1.6,wordBreak:"keep-all",marginBottom:12}}><LockKeyhole size={15} aria-hidden="true" style={{flexShrink:0,marginTop:3}}/><span>내담자의 개인정보 보호와 비밀보장을 위해 마련된 전용 소통 공간입니다.</span></div>}
          {!memberId && <><h3>메시지</h3><p>센터 관리자가 확인합니다. 일정 문의와 안내에 이용해 주세요.</p></>}
          <div
            className="roomFeed"
            ref={feed}
            role="log"
            aria-label="대화 내역"
            onScroll={(e) => {
              if (e.currentTarget.scrollTop < 8 && data.hasMore) void older();
            }}
          >
            {data.hasMore && (
              <button type="button" disabled={busy} onClick={older}>
                이전 대화 보기
              </button>
            )}
            {!data.messages.length && !out && <p>아직 메시지가 없습니다.</p>}
            {data.messages.map((m,i) => (
              <div key={m.id} data-message={m.id} data-latest={i===data.messages.length-1?"":undefined} data-mine={mine === m.sender}>
                {(!i||day.format(new Date(data.messages[i-1].sent_at))!==day.format(new Date(m.sent_at)))&&<time style={{display:'block',textAlign:'center',width:'100%',margin:'14px auto',fontSize:12,color:'#65758a'}}>{day.format(new Date(m.sent_at))}</time>}
                <small>
                  {m.sender === "office" ? "아우데" : "내담자"} ·{" "}
                  {clock.format(new Date(m.sent_at))}{m.sender==='client'&&m.seen?' · 읽음':''}
                </small>
                <div>
                  {memberId&&m.details?.ext&&<a href={'/api/room/file?member='+memberId+'&id='+m.id}>첨부파일 저장 ↓ </a>}
                  {m.body
                    .split(
                      /(https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}\b)/g,
                    )
                    .map((part, i) =>
                      i % 2 ? (
                        <a key={i} href={part} target="_blank" rel="noreferrer">
                          Google Meet 입장 ↗
                        </a>
                      ) : (
                        part
                      ),
                    )}
                </div>
              </div>
            ))}
            {out&&out.key===data.key&&!data.messages.some(m=>m.id===out.id)&&<div data-sending="" data-mine="true">
              <small role="status">{out.failed?'전송 확인 실패':'보내는 중…'}</small>
              <div>{out.body}</div>
              {out.failed&&<span><button type="button" disabled={busy} onClick={()=>void send(out)}>다시 보내기</button>
              <button type="button" disabled={busy} onClick={()=>setOut(undefined)}>닫기</button></span>}
            </div>}
          </div>
          {data.state !== "closed" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (out||busy||(!draft.trim())) return;
                void send({id:crypto.randomUUID(),body:draft.trim(),key:data.key})
              }}
            >
              <textarea
                aria-label="메시지"
                placeholder="메시지 입력"
                rows={2}
                maxLength={1500}
                value={draft}
                ref={composer}
                onKeyDown={e=>{
                  if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229&&window.matchMedia('(pointer:fine)').matches){
                    e.preventDefault();e.currentTarget.form?.requestSubmit()
                  }
                }}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button className="roomPrimary" disabled={busy || !!out || (!draft.trim())}>
                <Send size={15} />
                보내기
              </button>
            </form>
          )}
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

