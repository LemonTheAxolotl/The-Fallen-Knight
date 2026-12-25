import * as T from 'three'
import { radialMap } from '../arena.ts'
import type { World } from '../world.ts'
import { ground } from './layout.ts'
import { ease, mix, windowed } from '../poses.ts'
import { wrap } from '../motion.ts'
import type { Rest } from './rest.ts'

const count=76
export class RestView {
  private light=new T.PointLight(0xff8735,0,4.8)
  private points=new T.BufferAttribute(new Float32Array(count*3),3)
  private colors=new T.BufferAttribute(new Float32Array(count*3),3)
  private mat=new T.PointsMaterial({map:radialMap(),vertexColors:true,size:.093,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  private group=new T.Group()
  constructor(scene:T.Scene){
    const particles=new T.Points(new T.BufferGeometry().setAttribute('position',this.points).setAttribute('color',this.colors),this.mat)
    particles.frustumCulled=false
    this.group.add(this.light,particles)
    scene.add(this.group)
  }
  draw(w:World){
    const r=w.chapter?.rest
    this.group.visible=!!r
    if(!r)return
    const t=r.time,k=windowed(0,.87,6.12,7,t)
    const fire=r.fire,p=w.player
    this.light.position.set(fire.x,ground(fire.z)+.89,fire.z)
    this.light.intensity=k*(7+.61*Math.sin(t*14)+.32*Math.cos(t*31))
    this.mat.opacity=k
    for(let i=0;i<count;i++){
      const spark=i<40,o=spark?fire:p
      const u=(i*.618+t*(.37+.053*(i%7)))%1,a=i*4.28+u*2.6
      const radius=spark?.14+u*.28:.52+.19*Math.cos(i*73+u*3)
      this.points.setXYZ(i,o.x+radius*Math.sin(a),ground(o.z)+.1+u*(spark?2.06:1.63),o.z+radius*Math.cos(a))
      const b=Math.sin(u*Math.PI)*(spark?1.4:windowed(1.9,3.17,5.64,6.84,t)*1.65)
      this.colors.setXYZ(i,b,b*(spark?.33:.77),b*(spark?.038:.23))
    }
    this.points.needsUpdate=this.colors.needsUpdate=true
  }
}

// Blend in polar coordinates so even a rear approach never cuts through the knight.
export function orbitFire(view:T.PerspectiveCamera,r:Rest,side:number){
  const t=r.time,blend=windowed(0,1.36,5.85,7,t),sit=windowed(1.38,3,5.5,6.89,t)
  if(!blend)return
  const eye=view.position,aim=view.getWorldDirection(new T.Vector3())
  const x=mix(r.seat.x,r.fire.x,.375),z=mix(r.seat.z,r.fire.z,.375),y=ground(z)
  const azimuth=Math.atan2(eye.x-x,eye.z-z)
  const angle=azimuth+wrap(r.face+side*(1.88-.166*t)-azimuth)*blend
  const d=mix(Math.hypot(eye.x-x,eye.z-z),3.37-.29*sit,blend)
  const focus=aim.multiplyScalar(Math.max(1,Math.hypot(eye.x-x,eye.z-z))).add(eye)
  eye.set(x+Math.sin(angle)*d,mix(eye.y,y+1.64-.34*sit,blend),z+Math.cos(angle)*d)
  view.lookAt(focus.lerp(new T.Vector3(x,y+.95-.26*sit,z),blend))
  view.fov=mix(view.fov,45,blend)
}
