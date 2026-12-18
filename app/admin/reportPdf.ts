// Each JPEG is a complete A4 page. PDF offsets are measured in bytes.
export function pdfFile(images:string[]){
 const encoder=new TextEncoder(),parts:Uint8Array[]=[],offsets:number[]=[0]
 let size=0
 function add(p:string|Uint8Array){const b=typeof p==='string'?encoder.encode(p):p;parts.push(b);size+=b.length}
 function obj(id:number,body:string){offsets[id]=size;add(id+' 0 obj\n'+body+'\n')}
 add('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj')
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>\nendobj')
 images.forEach((img,i)=>{
  const id=3+3*i,b=Uint8Array.from(atob(img.split(',')[1]),s=>s.charCodeAt(0))
  obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>\nendobj')
  obj(id+1,'<< /Type /XObject /Subtype /Image /Width 1488 /Height 2105 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+b.length+' >>\nstream')
  add(b);add('\nendstream\nendobj\n')
  const paint='q 595 0 0 842 0 0 cm /Im Do Q'
  obj(id+2,'<< /Length '+paint.length+' >>\nstream\n'+paint+'\nendstream\nendobj')
 })
 const start=size
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const off of offsets.slice(1))add(String(off).padStart(10,'0')+' 00000 n \n')
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF')
 return new Blob(parts as BlobPart[],{type:'application/pdf'})
}
export async function renderPages(name:string,tests:string,date:string,sections:string[][],seal:string,gender='미입력'){
 const stamp=new Image();stamp.src=seal;await stamp.decode()
 await document.fonts.ready
 const pages:string[]=[],canvas=document.createElement('canvas')
 canvas.width=1488;canvas.height=2105
 const c=canvas.getContext('2d')!
 c.scale(2.5,2.5)
 let y=0
 function font(bold=false,size=11){c.font=(bold?'bold ':'')+size+'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'}
 function text(str:string,x:number,top:number,size=11,color='#292b2a',bold=false){
  font(bold,size);c.fillStyle=color;c.fillText(str,x,top,540-x)
 }
 function rule(top:number){c.fillStyle='#c6b8aa';c.fillRect(55,top,485,.65)}
 function begin(){
  c.fillStyle='white';c.fillRect(0,0,596,842)
  text('AUDE    /    COUNSELING CENTER',55,52,10,'#946c50',true);rule(68)
  y=104
 }
 function finish(){
  rule(783);text('아우데 심리상담센터     ·     내담자 전달용',55,803,9,'#786d66')
  text(String(pages.length+1).padStart(2,'0'),515,803,10)
  pages.push(canvas.toDataURL('image/jpeg',.94))
 }
 function room(h:number){if(y+h>762){finish();begin()}}
 function paragraph(str:string){
  let x=55,bold=false,under=false
  for(const token of str.split(/(\*\*|__|\n)/)){
   if(token==='**'){bold=!bold;continue}
   if(token==='__'){under=!under;continue}
   if(token==='\n'){x=55;y+=21;continue}
   for(const ch of Array.from(token)){
    font(bold);const w=c.measureText(ch).width
    if(x+w>540){x=55;y+=21}
    room(5);text(ch,x,y,11,'#2d302e',bold)
    if(under)c.fillRect(x,y+2,w,.6)
    x+=w
   }
  }
  y+=33
 }
 begin();text('심리검사 해석보고서',55,118,24,'#282725',true)
 text('PSYCHOLOGICAL ASSESSMENT REPORT',55,140,9,'#96765c')
 text('성명    '+name,55,177,11,'#49443e',true)
 text('성별    '+gender,245,177,11)
 text('검사실시자    이성민',390,177,11)
 if(date)text('해석상담일   '+date,390,140,10)
 y=203;paragraph('검사 구성    '+tests)
 sections.forEach(([heading,body])=>{
  room(76);text(heading,55,y+9,14,'#805737',true);y+=38
  paragraph(body.trim())
 })
 room(106);rule(y);text(new Date().toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'}),343,y+28,10)
 text('아우데 심리상담센터 대표 노재인',270,y+55,12,'#302e29',true)
 c.drawImage(stamp,459,y+9,69,69);finish()
 return pages
}
