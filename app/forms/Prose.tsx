import {createElement} from 'react'
export type Part=string|{tag:string;children:Part[];align?:string;color?:string;size?:string;href?:string}
const tags=['div','p','h2','h3','ul','ol','li','br','b','strong','i','em','u','span','font','hr','table','tbody','tr','td','a']
export function capture(el:Node):Part[]{
 return Array.from(el.childNodes).map(n=>{
 if(!(n instanceof HTMLElement))return n.textContent||''
 const tag=n.tagName.toLowerCase()
 return {tag:tags.includes(tag)?tag:'span',children:capture(n),align:n.style.textAlign,color:n.getAttribute('color')||n.style.color,size:n.getAttribute('size')||'',href:n.getAttribute('href')||''}
 })
}
export function prose(parts:Part[]):React.ReactNode{
 return parts.map((n,key)=>{
 if(typeof n==='string')return n
 const tag=tags.includes(n.tag)?n.tag:'span'
 return createElement(tag==='font'?'span':tag,{key,style:{textAlign:['right','center','left'].includes(n.align||'')?n.align:undefined,color:/^#[a-f0-9]{6}$/i.test(n.color||'')?n.color:undefined,fontSize:['','','13px','16px','19px','23px','28px','34px'][Number(n.size)]||undefined},href:tag==='a'&&/^https:\/\//i.test(n.href||'')?n.href:undefined},['hr','br'].includes(tag)?undefined:prose(n.children))
 })
}
