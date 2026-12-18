"use client";
import {Globe2,RefreshCw} from 'lucide-react'
import './office-visits.css'


import { officeFetch } from "./officeData";
import { useCallback, useEffect, useState } from "react";
import "./visitor-stats.css";

type Stats = { today: number; month: number; date: string };
export default function VisitorStats({compact=false}:{compact?:boolean}) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError(false);
    try {
      const response = await officeFetch("/api/admin/visitors", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const values=await response.json()
      if(!Number.isFinite(values?.today)||!Number.isFinite(values?.month))throw Error()
      setStats(values);
    } catch { setError(true); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if(compact)return <div className="officeVisits" role="region" aria-label="홈페이지 방문자" aria-busy={busy}>
    <strong><Globe2 size={19}/>홈페이지 방문자</strong>
    {error?<span role="status">집계 조회 실패</span>:<dl>{(['today','month'] as const).map(k=><div key={k}><dt>{k==='today'?'오늘':'이번 달'}</dt><dd>{stats?stats[k].toLocaleString('ko-KR'):'—'}<small>명</small></dd></div>)}</dl>}
    <button type="button" aria-label="방문자 수 새로고침" title="방문자 수 새로고침" onClick={load} disabled={busy}><RefreshCw size={16}/></button>
  </div>
  return <section className="visitorStats"  aria-label="홈페이지 방문 통계" aria-busy={busy}>
    <div className="visitorStatsHeading"><div><h2>홈페이지 방문</h2><p>아우데에 찾아온 발걸음</p></div><button type="button" disabled={busy} onClick={load}>{busy ? "불러오는 중…" : "새로고침"}</button></div>
    {error ? <p role="status">방문 통계를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p> : <dl><div><dt>오늘 방문자</dt><dd>{stats ? stats.today.toLocaleString("ko-KR") : "—"}<small>명</small></dd></div><div><dt>이번 달 방문자</dt><dd>{stats ? stats.month.toLocaleString("ko-KR") : "—"}<small>명</small></dd></div></dl>}
  </section>;
}
