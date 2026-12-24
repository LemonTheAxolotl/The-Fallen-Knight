import { angle, distance, sweepArc, turn, wrap } from '../motion.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import { tactics } from './enemies.ts'
import { route } from './echoConfig.ts'
import { clear, travel } from './geometry.ts'
import { Soldier } from './soldier.ts'

// The instructor never joins the reward-bearing party. The same swept blade,
// facing and safe windows apply, but failed attempts only produce feedback.
export class Sparring {
  guard=new Soldier('guard',route.spar.x,route.spar.z)
  demo=true
  timer=0
  idle=0
  get slow(){return this.demo&&this.timer>1.36&&this.timer<2.07}
  update(w:World,dt:number,parry:boolean){
    const e=this.guard,p=w.player,c=w.chapter!
    this.timer+=dt
    e.elapsed+=dt
    if(this.demo){
      const t=this.timer-.38
      if(t<0)return false
      if(t<route.wind){
        if(e.state!=='wind')e.set('wind',route.wind)
      }else if(t<route.wind+route.slash){
        if(e.state==='wind'){e.set('active',route.slash);w.emit('light',e)}
        if(!e.spent&&t>=route.wind+.155){
          e.spent=true
          if(parry)e.set('stagger',1)
          w.emit(parry?'parry':'perfect',e)
        }
      }else if(e.state==='active')e.set('recover')
      if(t>2.72){this.demo=false;e.set('pursue')}
      return false
    }
    this.idle+=dt
    if(p.action!=='idle'||p.vx||p.vz)this.idle=0
    const dir=angle(e,p),gap=distance(e,p)
    e.vx=e.vz=0
    if(e.state==='pursue'){
      e.yaw=turn(e.yaw,dir,dt*4)
      if(gap>1.54){
        const {x,z}=e
        travel(e,e.yaw,dt*1.8,c.walls,c.bodies)
        e.vx=(e.x-x)/dt;e.vz=(e.z-z)/dt
      }else if(Math.abs(wrap(dir-e.yaw))<.2){
        e.set('wind',route.wind);w.emit('sweep',e)
      }
    }else if(e.state==='wind'){
      if(e.duration-e.elapsed>.35)e.yaw=turn(e.yaw,dir,dt*3)
      if(e.progress>=1){e.set('active',route.slash);w.emit('light',e)}
    }else if(e.state==='active'){
      const arc=(t:number)=>e.yaw+(t*2-1)*tactics.swordArc
      if(!e.spent&&clear(e,p,c.walls)&&sweepArc(e,p,arc(e.progress-dt/e.duration),arc(e.progress),e.spec.reach,.1)){
        e.spent=true
        const evade=p.action==='roll'&&p.elapsed+1e-8>=T.roll.safe&&p.elapsed+1e-8<T.roll.unsafe
        const deflect=p.action==='parry'&&p.elapsed<T.knight.parry&&Math.abs(wrap(angle(p,e)-p.yaw))<T.knight.blockArc
        if(deflect||evade){
          w.emit(deflect?'parry':'perfect',p)
          if(deflect===parry)return true
        }else{
          p.hit=.8;w.emit('block',p)
          w.notice(p.action==='idle'?'Watch the blade':'Try again',.72)
        }
      }
      if(e.progress>=1)e.set('recover',1.12)
    }else if(e.progress>=1){
      if(this.idle>route.repeat&&distance(p,route.spar)>1){
        Object.assign(e,route.spar,{yaw:0})
        this.demo=true;this.timer=this.idle=0;e.set('patrol')
      }else e.set('pursue')
    }
    return false
  }
}
