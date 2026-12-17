import { officeFetch } from "./officeData";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Inbox,
  Wallet,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
} from "lucide-react";
import {
  Operations,
  monthTotals,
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
  const [missing,flag]=useState(false)
  useEffect(()=>{
    let live=true
    fetch('/api/admin/member-applications?count=1',{cache:'no-store'}).then(r=>r.json()).then(v=>{if(live)updateCount(Number(v))}).catch(()=>{})
    fetch('/api/admin/member-applications',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(rows=>{if(live)setApplications(rows)}).catch(()=>{if(live)flag(true)})
    return ()=>{live=false}
  },[])
  const entries=[...applications,...other].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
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
  const schedule = (data?.appointments || [])
    .filter(({ data: a }) => a.startAt && a.status !== "취소" && !a.archived)
    .sort((a, b) => Date.parse(a.data.startAt!) - Date.parse(b.data.startAt!));
  const selected = schedule.filter(
    (row) => seoulDate(row.data.startAt!) === date,
  );
  const booked = new Set(schedule.map((row) => seoulDate(row.data.startAt!)));
  const results = entries.filter((entry) =>
    [entry.name, entry.code].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  const next = selected.find(({data}) => data.status === "예약" && Date.parse(data.startAt!) >= Date.now());
  const metrics = [
    {
      title: "오늘 일정",
      icon: CalendarDays,
      count: data
        ? schedule.filter((row) => seoulDate(row.data.startAt!) === today)
            .length
        : null,
      url: "/admin/calendar",
    },
    {
      title: "신규 회원 신청",
      icon: Inbox,
      count: freshCount??(missing?null:applications.filter((e) => e.fresh).length),
      url: "/admin/members?tab=new",
    },
    {
      title: "미수납",
      icon: Wallet,
      count: data ? monthTotals(data, month).unpaidCount : null,
      url: "/admin/finance",
    },
  ];
  return (
    <section className="officeHome">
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
        <Link className="officePrimary" href={"/admin/calendar?new=" + date}>
          <Plus size={18} />
          일정 등록
        </Link>
      </div>
      <div className="officeMetrics">
        {metrics.map(({ title, count, url, icon: Icon }) => (
          <Link key={title} href={url}>
            <Icon size={22} />
            <div>
              {title}
              <strong>{count === null ? "—" : count + "건"}</strong>
            </div>
          </Link>
        ))}
      </div>
      <div className="officeSplit">
        <section>
          <div className="officeTop">
            <h2>{today === date ? "오늘의 일정" : date}</h2>
            <Link href="/admin/calendar">일정관리 ↗</Link>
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
                className="officeRow"
                data-next={next?.id === id}
                data-kind={a.kind}
                key={id}
                href={"/admin/calendar?appointment=" + encodeURIComponent(id)}
              >
                <time>{seoulLocal(a.startAt!).slice(11)}</time>
                <b>{a.clientName || a.title}</b>
                <span>{a.kind}</span>
                <small data-active={a.status === "예약"}>{a.status}</small>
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
          href={e.member?"/admin/members?tab=history&request="+e.id:(e.kind==="사연"?"/admin/stories?find=":"/admin/inbox?find=") + encodeURIComponent(e.code)}
        >
          <time>{e.code}</time>
          <b>{e.name}</b>
          <span>{e.kind}</span>
          <time>{seoulDate(e.date).slice(5).replace("-", ".")}</time>
          <small data-active={e.fresh}>{e.fresh ? "신규" : e.status}</small>
        </Link>
      ))}
      {missing&&<p>회원 신청을 불러오지 못했습니다. <a href="/admin/members">회원 관리</a></p>}
      {!results.length && (
        <p>{search ? "일치하는 접수가 없습니다." : "접수 내역이 없습니다."}</p>
      )}
      <Link
        className="officeMore"
        href={"/admin/inbox?find=" + encodeURIComponent(search)}
      >
        비회원 신청 보기 →
      </Link>
    </section>
  );
}

