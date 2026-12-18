import {singleAssessmentTests} from '../prices'
export const bundle=['MMPI-2','TCI','SCT']
export const direct=['HTP','KFD','TAT','Rorschach']
export const singles=[...bundle,...singleAssessmentTests.map(([name])=>name).filter(n=>!direct.includes(n)&&!bundle.includes(n)),'MMPI-A','JTCI']
const prices=new Map<string,number>(singleAssessmentTests.map(([n,p])=>[n,Number(p.replace(/\D/g,''))]))
export function quote(names:string[]){
 const pack=bundle.every(n=>names.includes(n))
 let sum=pack?140000:0
 for(const n of names){
  if(pack&&bundle.includes(n))continue
  const value=prices.get(n)
  if(value===undefined)return null
  sum+=value
 }
 return sum
}
// One RPC inserts a single order and charge. Materialize its slots on first edit.
export function slots(raw:unknown):Record<string,any>[]{
 if(!Array.isArray(raw))return []
 return raw.flatMap(item=>{
  if(!item?.orderId||!Array.isArray(item.orderItems))return [item]
  const {orderItems,...first}=item
  return [first,...orderItems.map((child:{id:string;testName:string})=>({...first,id:child.id,testName:child.testName}))]
 })
}
