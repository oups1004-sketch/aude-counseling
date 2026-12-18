'use client'
import {Player,type PlayerRef} from '@remotion/player'
import {useCurrentFrame} from 'remotion'
import {useEffect,useLayoutEffect,useRef} from 'react'

const frag=`precision highp float;
uniform float t;
varying vec2 uv;
float bell(float x){return exp(-x*x);}
void main(){
 float x=uv.x,y=uv.y;
 float u=x*4.6+0.32*sin(t+2.0*y);
 float v=y+0.18-0.93*x+0.135*sin(u+0.8*sin(t));
 float h=v+0.052*sin(10.0*x-2.0*t+3.0*y)+0.06*cos(t+u*1.4);
 vec3 c=mix(vec3(.98,.969,.944),vec3(.89,.826,.69),smoothstep(.3,1.1,x));
 c=mix(c,vec3(.68,.73,.54),0.85*bell((h+.14)*3.9));
 for(int i=0;i<6;i++){
  float k=float(i);
  float z=h+(k-2.6)*.124+.126*sin(1.8*u+k*1.56+sin(t+k))+.045*sin(x*13.+k+t);
  vec3 hue=mix(vec3(.88,.73,.45),vec3(.43,.56,.33),smoothstep(1.5,4.5,k));
  c=mix(c,hue,.48*bell((z+.049)*12.));
  c=mix(c,vec3(1.,.992,.954),.68*bell(z*22.)+.24*bell(z*250.)+.045*bell(z*24.)*sin(z*790.));
  c+=vec3(.044,.036,.02)*bell((z-.06)*10.);
 }
 c=mix(vec3(.975,.963,.94),c,smoothstep(.19,.83,x+.14*(1.-y)));
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 gl_FragColor=vec4(c+(grain-.5)*.021,1.);
}`
function setup(canvas:HTMLCanvasElement){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'})
 if(!gl)return
 const p=gl.createProgram()!
 for(const [type,code] of [[gl.VERTEX_SHADER,'attribute vec2 pos;varying vec2 uv;void main(){uv=.5+.5*pos;gl_Position=vec4(pos,0.,1.);}'],[gl.FRAGMENT_SHADER,frag]] as const){
  const s=gl.createShader(type)!
  gl.shaderSource(s,code);gl.compileShader(s);gl.attachShader(p,s);gl.deleteShader(s)
 }
 gl.linkProgram(p)
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return}
 gl.useProgram(p)
 const b=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,b)
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const loc=gl.getAttribLocation(p,'pos'),phase=gl.getUniformLocation(p,'t')
 gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
 return {draw(frame:number){gl.uniform1f(phase,frame*Math.PI*2/480);gl.drawArrays(gl.TRIANGLES,0,3)},dispose(){gl.deleteBuffer(b);gl.deleteProgram(p)}}
}
export function Silk(){
 const frame=useCurrentFrame(),el=useRef<HTMLCanvasElement>(null),renderer=useRef<ReturnType<typeof setup>>(undefined)
 useLayoutEffect(()=>{
  const node=el.current!
  const init=()=>{renderer.current=setup(node)}
  const lost=(e:Event)=>e.preventDefault()
  init();node.addEventListener('webglcontextlost',lost);node.addEventListener('webglcontextrestored',init)
  return()=>{node.removeEventListener('webglcontextlost',lost);node.removeEventListener('webglcontextrestored',init);renderer.current?.dispose()}
 },[])
 useLayoutEffect(()=>renderer.current?.draw(frame),[frame])
 return <canvas ref={el} width={960} height={360} style={{width:'100%',height:'100%'}}/>
}
export default function SilkPlayer({playing}:{playing:boolean}){
 const ref=useRef<PlayerRef>(null)
 useEffect(()=>{if(playing)ref.current?.play();else ref.current?.pause()},[playing])
 return <Player ref={ref} component={Silk} compositionWidth={960} compositionHeight={360} fps={24} durationInFrames={480} loop initiallyMuted controls={false} clickToPlay={false} showVolumeControls={false} style={{width:'100%',height:'100%'}}/>
}
