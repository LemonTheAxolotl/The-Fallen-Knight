import * as THREE from 'three'
import type { Cue, World } from './world.ts'
import type { Actor } from './actors.ts'
import { T } from './tuning.ts'
import { WrathFx } from './wrathFx.ts'
import { ground } from './chapter/layout.ts'
import { radialMap } from './arena.ts'

const vec=()=>new THREE.Vector3()
class Ribbon {
  private positions=new THREE.BufferAttribute(new Float32Array(18*8),3)
  private mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>
  private points=Array.from({length:9},()=>({low:vec(),high:vec(),life:0}))
  constructor(scene:THREE.Scene){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',this.positions)
    this.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xffedc1,side:THREE.DoubleSide,
      transparent:true,opacity:.22,blending:THREE.AdditiveBlending,depthWrite:false}))
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  reset(){this.points.forEach(p=>p.life=0);this.mesh.visible=false}
  draw(actor:Actor,swing:boolean,dt:number,gold:boolean){
    if(!dt)return
    const a=this.points
    a.forEach(p=>p.life=Math.max(0,p.life-dt))
    if(swing){
      const pt=a.pop()!
      actor.hilt.getWorldPosition(pt.low)
      actor.tip.getWorldPosition(pt.high)
      pt.low.lerp(pt.high,.55)
      pt.life=.105
      a.unshift(pt)
    }
    this.mesh.material.color.setHex(gold?0xffb22b:0xb9dbed)
    this.mesh.material.opacity=gold?.42:.24
    let i=0
    const push=(p:THREE.Vector3)=>this.positions.setXYZ(i++,p.x,p.y,p.z)
    for(let j=1;j<a.length&&a[j].life>0;j++){
      const l=a[j-1],r=a[j]
      r.low.lerp(r.high,Math.min(1,dt*15))
      push(l.low);push(l.high);push(r.high)
      push(r.high);push(r.low);push(l.low)
    }
    this.positions.needsUpdate=true
    this.mesh.geometry.setDrawRange(0,i)
    this.mesh.visible=i>0
  }
}

export class Effects {
  low=false
  private dust: {puff:THREE.Sprite; drift:THREE.Vector3; age:number}[]=[]
  private sparks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({color:0xffffff}),128)
  private pool=Array.from({length:128},()=>({p:vec(),v:vec(),color:new THREE.Color(),life:0}))
  private cur=0
  private stamp=new THREE.Object3D()
  private wave=new THREE.Mesh(new THREE.RingGeometry(.96,1,96),
    new THREE.MeshBasicMaterial({color:0xffb756,transparent:true,side:THREE.DoubleSide,depthWrite:false}))
  private crack:THREE.LineSegments
  private knight:Ribbon
  private wrath:WrathFx
  private boss:Ribbon
  constructor(scene:THREE.Scene){
    this.knight=new Ribbon(scene); this.boss=new Ribbon(scene)
    this.wrath=new WrathFx(scene)
    const map=radialMap()
    for(let i=0;i<12;i++){
      const puff=new THREE.Sprite(new THREE.SpriteMaterial({map,color:0xc5b6a2,depthWrite:false,transparent:true}))
      puff.visible=false
      scene.add(puff)
      this.dust.push({puff,drift:vec(),age:1})
    }
    this.sparks.frustumCulled=false;this.sparks.count=0
    this.wave.rotation.x=-Math.PI/2
    const paths=[]
    for(let i=0;i<14;i++){
      let x=0,z=0
      for(let j=0;j<7;j++){
        const a=i*.449+Math.sin(7.6*j+4*i)*.65
        paths.push(x,.025,z)
        x+=Math.cos(a)*.47;z+=Math.sin(a)*.47
        paths.push(x,.025,z)
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(paths,3))
    this.crack=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0xf2a057,transparent:true}))
    scene.add(this.wave,this.sparks,this.crack)
  }
  burst(e:Cue) {
    const floor=['wave','ground','plate','wrathImpact'].includes(e.name)
    const blue=['parry','block','healed'].includes(e.name)
    const heavy=['crush','perfect','wave','parry','wrathImpact'].includes(e.name)
    const n=(heavy?30:14)*(this.low?.55:1)
    for(let i=0;i<n;i++){
      const particle=this.pool[this.cur++%this.pool.length]
      particle.p.set(e.x,ground(e.z)+(floor?.12:1.25),e.z)
      particle.v.set((Math.random()-.5)*7,Math.random()*3.3+.6,(Math.random()-.5)*7)
      particle.life=.13+Math.random()*(heavy?.35:.23)
      particle.color.setHex(i%3===0?0xfffce3:blue?0x69ddff:e.name==='hurt'?0xe64427:0xffb13e)
    }
  }
  land(cue:Cue,yaw:number){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    this.dust.forEach((d,i)=>{
      const side=i%2?1:-1,a=i*2.4
      d.age=this.low&&i>=6?1:0
      d.puff.position.set(cue.x+side*(.15*c+.1*s),ground(cue.z)+.055,cue.z+side*(.1*c-.15*s))
      d.drift.set(Math.cos(a)*1.1,.22+.15*Math.sin(i),Math.sin(a)*1.1)
    })
  }
  reset(){
    this.pool.forEach(e=>e.life=0)
    this.dust.forEach(d=>{d.age=1;d.puff.visible=false})
    this.knight.reset();this.boss.reset()
  }
  draw(w:World,knight:Actor,boss:Actor,dt:number){
    const p=w.player,b=w.boss
    for(const d of this.dust){
      const t=d.age=Math.min(1,d.age+dt/.36)
      d.puff.visible=t<1
      if(t>=1)continue
      d.puff.position.addScaledVector(d.drift,dt*(1-t))
      d.puff.scale.set(.29+.68*t,.15+.34*t,1)
      d.puff.material.opacity=.29*(1-t)**2
    }
    this.wrath.draw(w,knight,this.low)
    const slam=p.action==='wrath'&&p.progress>=.835||p.action==='wrathRecovery'&&p.elapsed<.035
    const cut=['heavy','light','rising'].includes(p.action)&&p.progress>=.17&&p.progress<.59
    this.knight.draw(knight,w.chapter?.equipped!==false&&(cut||slam),dt,p.buff>0||p.action==='heavy'||slam)
    this.boss.draw(boss,w.mode==='duel'&&b.state==='active'&&b.attack!=='dash',dt,b.attack==='slam')
    const {wave,crack}=w
    this.wave.visible=!!wave
    if(wave){
      this.wave.scale.setScalar(wave.r)
      this.wave.position.set(wave.x,.12,wave.z)
      this.wave.material.opacity=Math.min(1,(T.slam.radius-wave.r)*.85)
    }
    this.crack.visible=!!crack
    if(crack){
      this.crack.position.set(crack.x,0,crack.z)
      this.crack.scale.setScalar(Math.min(1,(wave?.r??5)/3))
      ;(this.crack.material as THREE.LineBasicMaterial).opacity=wave?.85:.35
    }
    let i=0
    for(const e of this.pool){
      if(e.life<=0)continue
      e.life-=dt;e.v.y-=10*dt;e.p.addScaledVector(e.v,dt)
      this.stamp.position.copy(e.p);this.stamp.scale.set(.017,.017,Math.max(0,e.life)*.26)
      this.stamp.lookAt(e.p.x+e.v.x,e.p.y+e.v.y,e.p.z+e.v.z)
      this.stamp.updateMatrix()
      this.sparks.setMatrixAt(i,this.stamp.matrix)
      this.sparks.setColorAt(i++,e.color)
    }
    this.sparks.count=i
    this.sparks.instanceMatrix.needsUpdate=true
    if(this.sparks.instanceColor)this.sparks.instanceColor.needsUpdate=true
  }
}
