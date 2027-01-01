import { HomeActions } from "./AdminHeader";
import VisitorStats from './VisitorStats'
import "./letters.css"
import dynamic from 'next/dynamic'
const Detail=dynamic(()=>import('./OperationsWorkspace').then(m=>m.OperationDetail))
import { officeFetch } from "./officeData";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Inbox,
  Users,
  ChevronLeft,
  ChevronRight,

  Search,
} from "lucide-react";
import {
  Operations,

  seoulDate,
  seoulLocal,
} from "../lib/operations-model";

type Entry = {
  member?:string;
  id: string;
  code: string;
  name: string;
  date: string;
  kind: string;
  fresh: boolean;
  status: string;
};

export default function OfficeHome({ entries:other }: { entries: Entry[] }) {
  const [applications,setApplications]=useState<Entry[]>([])
  const [freshCount,updateCount]=useState<number|null>(null)
  const [counts,setCounts]=useState<{members:number;stories:number|null}>();
  const [missing,flag]=useState(false)
  useEffect(()=>{
    let live=true
    officeFetch('/api/admin/home-counts',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(live&&v)setCounts(v)}).catch(()=>{})
    officeFetch('/api/admin/member-applications?count=1',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(v=>{if(live&&v!=null&&Number.isSafeInteger(Number(v)))updateCount(Number(v))}).catch(()=>{})
    officeFetch('/api/admin/member-applications',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{if(live)setApplications(rows)}).catch(()=>{if(live)flag(true)})
    return ()=>{live=false}
  },[])
  const entries=useMemo(()=>[...applications,...other.filter(x=>x.kind==="사연")].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)),[applications,other])
  const [active,select]=useState(""),[saving,setSaving]=useState(false)
  const today = seoulDate();
  const [date, setDate] = useState(today);
  const [data, setData] = useState<Operations>();
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => {
    let active = true;
    officeFetch("/api/admin/operations")
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then(result => { if (active) setData(result); })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, []);
  const month = date.slice(0, 7);
  const [year, m] = month.split("-").map(Number);
  const first = new Date(year, m - 1, 1).getDay();
  const days = new Date(year, m, 0).getDate();
  function move(offset: number) {
    setDate(seoulDate(new Date(Date.UTC(year, m - 1 + offset, 1))));
  }
  const schedule = useMemo(()=>(data?.appointments || [])
    .filter(({ data: a }) => a.startAt && !["취소","불참"].includes(a.status||"") && !a.archived)
    .sort((a, b) => Date.parse(a.data.startAt!) - Date.parse(b.data.startAt!)),[data?.appointments]);
  const booked = useMemo(()=>{
    const days=new Map<string,typeof schedule>()
    for(const row of schedule){
      const key=seoulDate(row.data.startAt!)
      const list=days.get(key)
      if(list)list.push(row)
      else days.set(key,[row])
    }
    return days
  },[schedule])
  const selected=booked.get(date)??[];
  const results = entries.filter((entry) =>
    [entry.name, entry.code].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  const next = selected.find(({data}) => data.status === "예약" && Date.parse(data.startAt!) >= Date.now());
  const metrics = [
    {title:"전체 회원",icon:Users,count:counts?.members??null,url:"/admin/members",unit:"명"},
    {title:"신규 신청",icon:Inbox,count:freshCount,url:"/admin/applications?tab=new",unit:"건"},
    {title:"신규 사연",icon:Inbox,count:counts?.stories??other.filter(e=>e.kind==="사연"&&e.fresh).length,url:"/admin/stories",unit:"건"},
  ];
  return (
    <section className="officeHome">
      {data&&active&&data.appointments.filter(a=>a.id===active).map(row=><div key={row.id} className="opsWorkspace"><Detail row={row} data={data} busy={saving} onClose={()=>select('')} onEdit={()=>location.assign('/admin/calendar?appointment='+row.id)} onUpdated={r=>setData(prev=>prev?{...prev,charges:prev.charges.map(c=>c.id===r.id?r:c)}:prev)} onAction={async(action,fields)=>{
        setSaving(true)
        try{const res=await officeFetch('/api/admin/operations',{method:action==='delete'?'DELETE':'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,version:row.data.version,action,...fields})});const x=await res.json();if(!res.ok)throw Error(x.error);if(action==='delete'){select('');setData({...data,appointments:data.appointments.filter(a=>a.id!==row.id),charges:data.charges.filter(c=>c.id!==row.data.chargeId)});return}setData({...data,appointments:data.appointments.map(a=>a.id===x.id?x:a),charges:data.charges.map(c=>c.id===x.linkedCharge?.id?x.linkedCharge:c)});select('')}finally{setSaving(false)}
      }}/></div>)}
      <div className="todaySticky">
      <div className="officeTop">
        <div>
          <h1>오늘의 업무</h1>
          <time>
            {new Date(today).toLocaleDateString("ko-KR", {
              dateStyle: "full",
              timeZone: "Asia/Seoul",
            })}
          </time>
        </div>
        <HomeActions/>
      </div>
      <div className="officeMetrics">
        {metrics.map(({ title, count, url, icon: Icon, unit }) => (
          <Link key={title} href={url}>
            <Icon size={22} />
            <div>
              {title}
              <strong>{count === null ? "—" : count + unit}</strong>
            </div>
          </Link>
        ))}
      </div>
      </div>
      <VisitorStats compact/>
      <div className="officeSplit">
        <section>
          <div className="officeTop">
            <h2>{new Date(date+"T12:00:00+09:00").toLocaleDateString("ko-KR",{month:"long",day:"numeric",weekday:"long",timeZone:"Asia/Seoul"})}{date===today?" · 오늘":""}</h2>{data&&<small>{selected.length}건</small>}
          </div>
          {!data ? (
            <p>
              {failed
                ? "일정을 불러오지 못했습니다."
                : "일정을 확인하고 있습니다."}
            </p>
          ) : !selected.length ? (
            <p>등록된 일정이 없습니다.</p>
          ) : (
            selected.map(({ id, data: a }) => (
              <Link
                className="dayBooking"
                data-next={next?.id === id}
                data-kind={a.kind}
                key={id}
                href={"/admin/calendar?appointment=" + encodeURIComponent(id)} onClick={e=>{e.preventDefault();select(id)}}
              >
                <time>{seoulLocal(a.startAt!).slice(11)}</time>
                <div><b>{a.clientName || a.title}</b><span>{a.kind}{a.sessionNo?" · "+a.sessionNo+"회기":""}</span></div>
                <small data-active={a.status === "예약"}>{a.status}</small><ChevronRight size={16}/>
              </Link>
            ))
          )}
        </section>
        <section className="officeMonth">
          <div className="officeTop">
            <button aria-label="이전 달" onClick={() => move(-1)}>
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setDate(today)} title="오늘로 이동">
              {year}년 {m}월
            </button>
            <button aria-label="다음 달" onClick={() => move(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="officeGrid">
            {Array.from("일월화수목금토", (d) => (
              <span key={d}>{d}</span>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const key = month + "-" + String(i + 1).padStart(2, "0");
              return (
                <button
                  key={key}
                  aria-label={key}
                  style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
                  aria-pressed={date === key}
                  data-booked={booked.has(key)}
                  onClick={() => setDate(key)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <div className="officeTop">
        <h2>{search ? "접수 검색" : "최근 접수"}</h2>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="이름 또는 신청번호 검색"
            placeholder="이름, 신청번호"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="officeRow officeEntry">
        <span>신청번호</span>
        <span>이름</span>
        <span>신청 유형</span>
        <span>접수일</span>
        <span>상태</span>
      </div>
      {results.slice(0, search ? 20 : 5).map((e) => (
        <Link
          className="officeRow officeEntry"
          key={e.id}
          href={e.member?"/admin/applications?request="+e.id:(e.kind==="사연"?"/admin/stories?find=":"/admin/inbox?find=") + encodeURIComponent(e.code)}
        >
          <time>{e.code}</time>
          <b>{e.name}</b>
          <span>{e.kind}</span>
          <time>{seoulDate(e.date).slice(5).replace("-", ".")}</time>
          <small data-active={e.fresh}>{e.fresh ? "신규" : e.status}</small>
        </Link>
      ))}
      {missing&&<p>회원 신청을 불러오지 못했습니다. <a href="/admin/applications">신청 관리</a></p>}
      {!results.length && (
        <p>{search ? "일치하는 접수가 없습니다." : "접수 내역이 없습니다."}</p>
      )}
      <Link
        className="officeMore"
        href="/admin/applications"
      >
        신청 보기 →
      </Link>
    </section>
  );
}
