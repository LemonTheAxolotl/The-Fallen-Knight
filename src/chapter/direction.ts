import * as T from 'three'
import { ease, mix } from '../poses.ts'
import { clamp } from '../motion.ts'
import { sites } from './layout.ts'
import { blast, type Film } from './cinematics.ts'

// Eye, point of interest and vertical field of view in room coordinates.
// Movement is continuous inside a shot. Cuts hide the change of dressing.
type Shot=[number,number,number,number,number,number,number]
const opening:Shot[]=[
  [-2.8,1.58,119.5,.78,.67,123.53,43],
  [-.05,.816,121.83,1,.81,123.55,34],
  [1.61,.86,122.48,1,.82,123.6,31],
  [3.41,1.66,123.32,1.08,1.26,116.76,64],
  [2.58,1.38,123.47,1.05,1.35,114.1,59],
  [3.28,1.38,120.23,.98,.98,123.39,46],
  [3.15,1.62,119.51,1,1.14,122.8,49],
  [2.6,1.72,123.4,1,1.4,117,52],
  [1,1.836,123.02,1,1.17,119.14,52]
]
const dressing:Shot[]=[
  [3.87,1.36,87.12,1.4,1.25,84.5,47],[3.53,1.39,86.28,1.4,1.32,84.11,42],
  [.89,1.67,83.88,1.13,1.62,83.17,24],[1.05,1.65,83.71,1.13,1.62,83.17,22],
  [2.12,1.33,83.94,1.4,1.31,84.96,35],[1.92,1.46,84.04,1.4,1.31,84.97,32],
  [.97,1.51,84.25,1.4,1.31,84.65,28],[1.17,1.46,84.19,1.4,1.31,84.67,29],
  [2.18,1.62,84.22,1.66,1.43,84.95,29],[2.09,1.58,84.41,1.65,1.44,84.97,30],
  [.37,1.38,85.85,1.4,1.35,85,43],[.58,1.27,86,1.4,1.19,85,45],
  [2.08,1.6,83.98,1.4,1.77,84.93,34],[1.52,1.49,84.14,1.4,1.64,84.96,31],
  [.2,1.1,84,1.27,1.07,84.95,47],[.25,1.01,83.52,1.45,1.1,84.96,47],
  [3.34,.73,83.85,1.63,1.14,84.92,47],[3.09,.8,83.44,1.67,1.23,84.92,50],
  [2.22,.81,83.5,1.4,1.29,85,57],[1.09,.7,83.26,1.4,1.14,85,62]
]
export function direct(f:Film,cam:T.PerspectiveCamera,reduced:boolean){
  const t=f.time,cell=f.kind==='escape'
  let shot:Shot=opening[0]
  function move(rows:Shot[],i:number,a:number,b:number){
    const k=ease(a,b,t)
    shot=rows[i].map((x,j)=>mix(x,rows[i+1][j],k)) as Shot
  }
  let z=sites.armoury.z,speed=0
  if(cell){
    z=mix(123.61,sites.start.z,ease(13.08,16.32,t))
    const a=clamp((t-13.08)/3.24)
    speed=6*a*(1-a)*4.11/3.24
    if(t<4.5)move(opening,0,0,4.5)
    else if(t<9)move(opening,1,4.5,9)
    else if(t<11.55)move(opening,3,9,11.55)
    else if(t<13.7)move(opening,5,11.55,13.7)
    else move(opening,7,13.7,17.86)
  }else{
    const cuts=[0,1.24,2.08,2.98,3.96,4.87,5.54,7.03,7.87,8.55,11]
    const i=cuts.findIndex(n=>n>t)-1
    move(dressing,i*2,cuts[i],cuts[i+1])
    z+=1.38*(1-ease(0,1.33,t))
    const a=clamp(t/1.33)
    speed=6*a*(1-a)*1.38/1.33
  }
  const [x,y,eyeZ,tx,ty,tz,lens]=shot
  const shake=cell&&!reduced&&t>=blast?.147*Math.exp(-(t-blast)*1.52):0
  cam.position.set(x+shake*Math.sin(122*t),y+shake*Math.sin(91*t),eyeZ)
  cam.lookAt(tx,ty,tz)
  cam.fov=lens;cam.updateProjectionMatrix()
  return {x:cell?sites.start.x:sites.armoury.x,z,speed}
}
