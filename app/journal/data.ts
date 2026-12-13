export const topics=["관계","감정","자기이해","삶과 진로"];
export const table="/rest/v1/aude_journal";
export type Post={id:string;title:string;topic:string;issue_date:string;published:boolean;body:string;cover:string;video:string;views:number};
export function imageUrl(url:string){
  try {return new URL(url).protocol==="https:"?url:""} catch{return ""}
}
export function videoUrl(url:string){
  try {
    const u=new URL(url);
    const id=u.hostname==="youtu.be"?u.pathname.slice(1):["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)?u.searchParams.get("v")||u.pathname.split("/")[2]:"";
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id)?"https://www.youtube.com/watch?v="+id:"";
  }catch{return ""}
}
