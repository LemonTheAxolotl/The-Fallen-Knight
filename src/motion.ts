import { T } from './tuning.ts'
export interface Point { x:number; z:number }
export const dummy = { x:-3, z:4, radius:.45 }
export const bell = { x:2.2, z:3.5, radius:.47 }
export const distance = (a:Point,b:Point) => Math.hypot(b.x-a.x,b.z-a.z)
export const angle = (a:Point,b:Point) => Math.atan2(b.x-a.x,b.z-a.z)
export const wrap = (a:number) => Math.atan2(Math.sin(a),Math.cos(a))
export const clamp = (v:number, lo=0, hi=1) => Math.min(hi,Math.max(lo,v))
export const smooth = (t:number) => clamp(t)**2*(3-2*clamp(t))
export const turn = (a:number,b:number,limit:number) => a+clamp(wrap(b-a),-limit,limit)
export function forward(a:number, amount=1) {
  return { x:Math.sin(a)*amount, z:Math.cos(a)*amount }
}
export function offset(p:Point, a:number, amount:number) {
  const d=forward(a,amount)
  return {x:p.x+d.x,z:p.z+d.z}
}
export function direction(right:number, ahead:number, yaw:number) {
  return yaw - Math.atan2(right,ahead)
}
export class Body {
  x:number; z:number
  y=0; vx=0; vz=0; yaw:number; radius:number
  constructor(x:number,z:number,yaw:number,radius:number) {
    this.x=x; this.z=z; this.yaw=yaw; this.radius=radius
  }
  localVelocity() {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw)
    return {moveX:c*this.vx-s*this.vz,moveZ:s*this.vx+c*this.vz}
  }
}
type Solid = Point & {radius:number}
// Sweep a vertical capsule's footprint in small segments. Remove the normal
// component of blocked motion while retaining tangential motion along the wall.
export function move(body:Body,yaw:number,travel:number,solids:Solid[]) {
  const n=Math.max(1,Math.ceil(Math.abs(travel)/.06))
  const {x,z}=forward(yaw,travel/n), edge=T.wall-body.radius
  let wall=false
  for(let i=0;i<n;i++) {
    body.x+=x; body.z+=z
    for (const other of solids) {
      const r=body.radius+other.radius, d=distance(body,other)
      if(d<r && d>0) {
        body.x=other.x+(body.x-other.x)*r/d
        body.z=other.z+(body.z-other.z)*r/d
      }
    }
    if(Math.abs(body.x)>edge || Math.abs(body.z)>edge) wall=true
    body.x=clamp(body.x,-edge,edge)
    body.z=clamp(body.z,-edge,edge)
  }
  return wall
}
// The interior of the four walls is convex. A swept radial blade traces
// a sector with rounded ends. Test the nearest segment against the hurt disc.
export function sweep(source:Point, target:Solid, a:number, b:number, reach:number, width:number) {
  if(Math.max(Math.abs(source.x),Math.abs(source.z),Math.abs(target.x),Math.abs(target.z))>T.wall) return false
  return sweepArc(source,target,a,b,reach,width)
}
export function sweepArc(source:Point, target:Solid, a:number,b:number,reach:number,width:number){
  const delta=wrap(b-a)
  const theta=a+clamp(wrap(angle(source,target)-a),Math.min(0,delta),Math.max(0,delta))
  const v=forward(theta)
  const proj=(target.x-source.x)*v.x+(target.z-source.z)*v.z
  return proj>=0 && distance(offset(source,theta,clamp(proj,0,reach)),target)<=target.radius+width
}
