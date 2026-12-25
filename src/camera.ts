import * as THREE from 'three'
import { T } from './tuning.ts'
import { ground } from './chapter/layout.ts'
import { orbitFire } from './chapter/restView.ts'
import { clear } from './chapter/geometry.ts'
import type { World } from './world.ts'
import { angle, clamp, distance, forward, turn, wrap } from './motion.ts'

// Keep the eye level independent of the rig, especially through the roll.
export const exploration={pull:3.52, pitch:Math.atan2(.666,3.88), height:1.17, aim:.36, fov:52}
export class FollowCamera {
  view=new THREE.PerspectiveCamera(57,1,.045,125)
  yaw=Math.PI
  orbitInput=0
  private targetYaw=Math.PI
  private pitch=exploration.pitch
  private targetPitch=exploration.pitch
  private pull=exploration.pull
  private shoulder=0
  private restSide=0
  private gateLook=true
  private shake=0
  private x=0
  private z=7
  reset(w:World){
    this.x=w.player.x; this.z=w.player.z
    this.gateLook=true
    this.targetYaw=this.yaw=Math.PI
    this.pitch=this.targetPitch=exploration.pitch
    this.pull=exploration.pull
    this.shake=this.shoulder=0
    this.update(w,0,true)
  }
  orbit(dx:number,dy:number,sensitivity:number,lock:boolean) {
    this.orbitInput+=Math.abs(dx)+Math.abs(dy)
    if(dx||dy)this.gateLook=false
    if(!lock) this.targetYaw-=dx*sensitivity*.0026
    this.targetPitch=clamp(this.targetPitch+dy*sensitivity*.0021,-.12,.74)
  }
  kick(strength:number){this.shake=Math.max(this.shake,strength)}
  title(time:number){
    const a=this.view.aspect
    const narrow=clamp((1.5-a)/.5)
    this.view.position.set(.48-.84*narrow+.065*Math.sin(time*.19),
      1.28+.023*Math.sin(time*.31),10.15+.44*narrow)
    this.view.rotation.order='YXZ'
    this.view.rotation.set(.052,.325*Math.min(1,a/1.55)+.009*Math.cos(time*.21),0)
    this.view.fov=Math.max(56,68-a*7);this.view.updateProjectionMatrix()
  }
  update(w:World,dt:number,reduced:boolean) {
    const p=w.player, b=w.target, locked=w.locked
    const training=w.chapter?.echo?.training&&w.chapter.equipped
    const d=training&&!locked?2.6:distance(p,b)
    if(w.fighting) this.gateLook=true
    if(w.mode==='won'&&this.gateLook&&w.endTime>.96&&w.endTime<4.7){
      this.targetYaw=turn(this.targetYaw,angle(p,{x:0,z:-12}),dt*1.75)
      this.targetPitch=.14
    }
    if(locked){
      this.targetYaw=angle(p,b)
      const delta=wrap(this.targetYaw-this.yaw)
      const rolling=p.action==='roll'
      const rate=rolling && p.progress<.42?4.8:9
      this.yaw=turn(this.yaw,this.targetYaw,Math.min(dt*rate,Math.abs(delta)*(1-Math.exp(-dt*12))))
      this.targetYaw=this.yaw
    }else this.yaw+=wrap(this.targetYaw-this.yaw)*(1-Math.exp(-dt*33))
    this.pitch+=((locked?clamp(this.targetPitch,.11,.38):this.targetPitch)-this.pitch)*(1-Math.exp(-15*dt))
    // Slide to one side of the line of attack so the helmet never hides the axe.
    this.shoulder+=((locked?.54:training?.38:0)-this.shoulder)*(1-Math.exp(-dt*7))
    const v=forward(this.yaw+this.shoulder)
    const center=forward(this.yaw)
    const blend=1-Math.exp(-dt*19)
    this.x+=(p.x-this.x)*blend; this.z+=(p.z-this.z)*blend
    const prison=w.chapter&&(!w.chapter.bossStarted||w.mode==='won'||w.mode==='results')
    const edge=prison?Infinity:T.wall-.34
    const lockMix=this.shoulder/.54
    const giant=!!w.chapter?.woods?.king
    const desired=exploration.pull+(5.08-exploration.pull)*lockMix+(giant?2.8:w.chapter?.woods?.dash.time?1.2:0)
    const maxX=(edge+Math.sign(v.x)*this.x)/Math.max(.00001,Math.abs(v.x))
    const maxZ=(edge+Math.sign(v.z)*this.z)/Math.max(.00001,Math.abs(v.z))
    let room=Math.max(.005,Math.min(maxX,maxZ))
    if(prison){
      room=0
      const start={x:this.x,z:this.z}
      for(let d=.085;d<=desired+.085;d+=.085){
        if(!clear(start,{x:this.x-v.x*d,z:this.z-v.z*d},w.chapter!.walls,.19))break
        room=d
      }
    }
    this.pull=Math.min(room,this.pull+(desired-this.pull)*(1-Math.exp(-dt*10)))
    // Maintain overhead clearance until the camera has actually left the wall.
    const close=1-clamp(Math.min(room/desired,this.pull/exploration.pull))
    const ahead=exploration.aim+(Math.min(d*.52,2.65)-exploration.aim)*lockMix
    const h=exploration.height+(1.98-exploration.height)*lockMix+(w.chapter?ground(p.z):0)+(giant?.83:0)
    let y=h+(this.pull+ahead)*Math.tan(this.pitch)+close*3.95
    if(prison&&p.z>69)y=Math.min(y,p.z>111?4.11:5.02)
    this.shake=Math.max(0,this.shake-dt*.58)
    const shake=reduced?0:this.shake
    this.view.position.set(clamp(this.x-v.x*this.pull,-edge,edge),
      y+shake*Math.sin(145*w.time),clamp(this.z-v.z*this.pull,-edge,edge))
    const targetDistance=ahead+close*.7
    this.view.lookAt(this.x+center.x*targetDistance+shake*Math.sin(101*w.time),
      h+(locked?0:Math.min(.35,p.y*.33)), this.z+center.z*targetDistance)
    this.view.fov=exploration.fov+11*lockMix+close*16+clamp(1.38-this.view.aspect)*11
    if(w.chapter?.rest){
      const r=w.chapter.rest
      if(!this.restSide)this.restSide=wrap(angle(r.seat,this.view.position)-r.face)<0?-1:1
      orbitFire(this.view,r,this.restSide)
    }else this.restSide=0
    this.view.updateProjectionMatrix()
  }
}
