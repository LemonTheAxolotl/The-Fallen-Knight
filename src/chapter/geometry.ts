import { clamp, distance, forward, type Body, type Point } from '../motion.ts'
import type { Block } from './layout.ts'

// Slab test used for camera rays, line of sight and swept projectiles.
export function clear(a:Point,b:Point,walls:Block[],pad=0){
  for(const o of walls){
    const dx=b.x-a.x, dz=b.z-a.z
    const x=o.x-a.x,z=o.z-a.z,h=o.w/2+pad,k=o.d/2+pad
    if(Math.abs(x)>Math.abs(dx)+h||Math.abs(z)>Math.abs(dz)+k)continue
    if((!dx&&Math.abs(x)>h)||(!dz&&Math.abs(z)>k))continue
    const l=dx?(x-h)/dx:-Infinity,r=dx?(x+h)/dx:Infinity
    const t=dz?(z-k)/dz:-Infinity,u=dz?(z+k)/dz:Infinity
    if(Math.max(0,Math.min(l,r),Math.min(t,u))<=Math.min(1,Math.max(l,r),Math.max(t,u)))return false
  }
  return true
}
export function travel(body:Body,yaw:number,d:number,walls:Block[],others:Body[]){
  const steps=Math.max(1,Math.ceil(Math.abs(d)/.055)),v=forward(yaw,d/steps)
  const r=body.radius
  for(let i=0;i<steps;i++){
    const x=body.x,z=body.z
    body.x+=v.x;body.z+=v.z
    for(const o of others){
      if(o===body)continue
      const gap=distance(body,o)
      if(gap>=o.radius+r||!gap)continue
      body.x=o.x+(body.x-o.x)*(o.radius+r)/gap
      body.z=o.z+(body.z-o.z)*(o.radius+r)/gap
    }
    for(const o of walls){
      const dx=body.x-clamp(body.x,o.x-o.w/2,o.x+o.w/2)
      const dz=body.z-clamp(body.z,o.z-o.d/2,o.z+o.d/2)
      const len=Math.hypot(dx,dz)
      if(len<r&&len>0){body.x+=dx*(r-len)/len;body.z+=dz*(r-len)/len}
    }
    if(others.some(o=>o!==body&&distance(body,o)<o.radius+r-.0001)){
      body.x=x;body.z=z
    }
  }
}
