'use client'
import styles from './directory.module.css'
type Member={preview:boolean;withdrawn?:boolean;gender?:string;age:string;region:string;joined:string}
function group(a:string[]){const m=new Map<string,number>();for(const v of a)m.set(v,(m.get(v)||0)+1);return Array.from(m)}
function Bars({title,rows,total}:{title:string;rows:[string,number][];total:number}){return <section><h2>{title}</h2>{rows.length?rows.map(([label,n])=><div className={styles.statRow} key={label}><span>{label}</span><strong>{n}</strong><div><i style={{width:100*n/Math.max(1,total)+'%'}}/></div></div>):<p>데이터 없음</p>}</section>}
export default function Stats({items}:{items:Member[]}){
 const real=items.filter(m=>!m.preview&&!m.withdrawn),n=real.length
 const genders=group(real.map(m=>m.gender||'미입력'))
 let at=0;const colors=['#4c79bc','#a7bfe2','#d4deeb','#e9edf3']
 const arc=genders.map(([,c],i)=>{const start=at;at+=c/Math.max(n,1)*100;return colors[i%colors.length]+' '+start+'% '+at+'%'})
 const ages=group(real.map(m=>{const v=Number(m.age.match(/만 (\d+)세/)?.[1]);return Number.isFinite(v)?(v<20?'10대':v>=60?'60대 이상':Math.floor(v/10)*10+'대'):'미입력'})).sort((a,b)=>a[0].localeCompare(b[0]))
 const regions=group(real.map(m=>m.region==='—'?'미입력':m.region.split(' ')[0])).sort((a,b)=>b[1]-a[1])
 const months=group(real.map(m=>m.joined.slice(0,7))).sort((a,b)=>a[0].localeCompare(b[0])).slice(-6)
 return <aside className={styles.stats}><section><h2>회원 통계 <small>테스트 제외</small></h2><div className={styles.donutRow}><div className={styles.donut} role="img" aria-label={'회원 '+n+'명'} style={{background:n?'conic-gradient('+arc.join(',')+')':'#edf1f7'}}><b>{n}<small>명</small></b></div><div>{genders.map(([g,c],i)=><p key={g}><i style={{background:colors[i%colors.length]}}/>{g} <b>{c}</b></p>)}</div></div></section><Bars title="연령대" rows={ages} total={n}/><Bars title="거주지역" rows={regions.slice(0,6)} total={n}/><Bars title="월별 가입" rows={months} total={Math.max(1,...months.map(x=>x[1]))}/></aside>
}
