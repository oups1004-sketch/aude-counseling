'use client'
import {useEffect,useState} from 'react'
import {type Intake,unavailable} from './intake'
let pending:Promise<Intake>|undefined
export function useIntake(enabled=true){
 const [status,set]=useState<Intake>()
 useEffect(()=>{
  if(!enabled)return
  let alive=true
  const refresh=()=>{
   if(document.hidden)return
   pending??=fetch('/api/counseling-status',{cache:'no-store'}).then(r=>r.ok?r.json():unavailable).catch(()=>unavailable).finally(()=>{pending=undefined})
   pending.then(s=>{if(alive)set(s)})
  }
  refresh()
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('online',refresh)
  window.addEventListener('aude-intake-check',refresh)
  return()=>{alive=false;document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh);window.removeEventListener('aude-intake-check',refresh)}
 },[enabled])
 return status
}
