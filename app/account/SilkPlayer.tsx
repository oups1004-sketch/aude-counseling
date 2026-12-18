'use client'
import {Player,type PlayerRef} from '@remotion/player'
import {useCurrentFrame} from 'remotion'
import {useEffect,useLayoutEffect,useRef} from 'react'

const tau=Math.PI*2
function makePetal(layer:number){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=384
 const ctx=canvas.getContext('2d')!
 ctx.setTransform(320,0,0,320,0,192)
 const ink=ctx.createLinearGradient(0,0,1,.24)
 ink.addColorStop(0,'#ffe1a2')
 ink.addColorStop(.42,['#456153','#887f56','#b58d59'][layer])
 ink.addColorStop(.83,['#719280','#c59859','#efd091'][layer])
 ink.addColorStop(1,'#fffef2')
 ctx.fillStyle=ink
 ctx.strokeStyle=ink
 ctx.lineWidth=.65/160
 for(let j=0;j<13;j++){
  const u=j/13
  const w=.47
  ctx.beginPath()
  ctx.moveTo(.09,0)
  ctx.bezierCurveTo(.4,-w*u,1.09,-w+.15*u,1-.28*u,.08+.29*u)
  ctx.bezierCurveTo(.85,.51-.1*u,.31,.13+.38*u,.09,0)
  ctx.globalAlpha=.026
  ctx.fill()
  ctx.globalAlpha=j===0?.84:.37
  ctx.stroke()
 }

 return canvas
}
export function Silk(){
 const petals=useRef<HTMLCanvasElement[]>([])
 const frame=useCurrentFrame(),el=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
  const ctx=el.current?.getContext('2d')
  if(!ctx)return
  ctx.setTransform(2,0,0,2,-960,0)
  ctx.clearRect(0,0,960,360)
  const t=tau*frame/480
  ctx.translate(731,180+5*Math.sin(t))
  ctx.rotate(.18*Math.sin(t))
  for(let layer=0;layer<3;layer++){
   const phase=t*2-layer*.68
   const open=.5-.5*Math.cos(phase)
   const radius=(142+22*open)*[1,.78,.51][layer]
   ctx.save()
   ctx.rotate(layer*.48+.28*Math.sin(phase))
   ctx.scale(radius,radius)
   const petal=petals.current[layer]??=makePetal(layer)
   for(let i=0;i<9;i++){
    ctx.rotate(tau/9)
    const spread=.84+.28*open
    ctx.drawImage(petal,0,-.6*spread,1.2,1.2*spread)
   }
   ctx.restore()
  }
 },[frame])
 return <canvas ref={el} width={960} height={720} style={{position:'absolute',right:0,width:'50%',height:'100%'}}/>
}
export default function SilkPlayer({playing}:{playing:boolean}){
 const ref=useRef<PlayerRef>(null)
 useEffect(()=>{if(playing)ref.current?.play();else ref.current?.pause()},[playing])
 return <Player ref={ref} component={Silk} compositionWidth={960} compositionHeight={360} fps={24} durationInFrames={480} loop initiallyMuted controls={false} clickToPlay={false} showVolumeControls={false} style={{width:'100%',height:'100%'}}/>
}
