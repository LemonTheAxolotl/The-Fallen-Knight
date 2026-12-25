import { angle, offset, smooth, wrap, type Point } from '../motion.ts'
import type { World } from '../world.ts'
import type { Journey } from '../woods/saves.ts'

type Checkpoint='rest'|Exclude<Journey['rest'],'start'|'boss'>
const cues=[1.49,1.98,2.68,5.73,6.35]
export class Rest {
  time=0
  fire:Point
  seat:Point
  face:number
  checkpoint:Checkpoint
  private start:Point
  private yaw:number
  private hp:number
  private stamina:number
  constructor(w:World,fire:Point,checkpoint:Checkpoint){
    const p=w.player
    this.start={x:p.x,z:p.z};this.yaw=p.yaw
    this.hp=p.hp;this.stamina=p.stamina
    this.fire=fire;this.checkpoint=checkpoint
    this.face=angle(p,fire)
    this.seat=offset(fire,this.face,-1.82)
  }
  advance(w:World,dt:number,skip:boolean){
    const c=w.chapter!,p=w.player
    if(c.rest!==this)return
    const prev=this.time,t=this.time=skip||prev+dt>=7-1e-9?7:prev+dt
    const u=Math.min(1,t),move=smooth(u)
    p.yaw=this.yaw+wrap(this.face-this.yaw)*smooth(t/.86)
    p.x=this.start.x+(this.seat.x-this.start.x)*move
    p.z=this.start.z+(this.seat.z-this.start.z)*move
    p.vx=(this.seat.x-this.start.x)*6*u*(1-u)
    p.vz=(this.seat.z-this.start.z)*6*u*(1-u)
    const heal=smooth((t-1.9)/4.7)
    p.hp=Math.round(this.hp+(p.maxHP-this.hp)*heal)
    p.stamina=this.stamina+(p.maxStamina-this.stamina)*heal
    if(t<7){
      if(Math.floor(t*3)!==Math.floor(prev*3))w.emit('restFire',this.fire)
      for(const at of cues)if(prev<at&&t>=at)w.emit(at===1.49?'plantSword':'restArmour',p)
      return
    }
    p.hp=p.maxHP;p.stamina=p.maxStamina;p.potions=p.capacity
    p.winded=false;p.regenDelay=0
    c.rest=undefined;c.lastFire=this.fire
    if(this.checkpoint==='rest'){
      c.rested=true;c.completed=8;c.save(w,'rest')
    }else{
      c.woods!.data.rest=this.checkpoint;c.woods!.save(w)
    }
    w.emit('healed',p);w.notice('Rest Restored',2.4)
  }
}

export function startRest(w:World,fire:Point,checkpoint:Checkpoint){
  const c=w.chapter!,p=w.player
  if(w.mode!=='escape'||!c.equipped||c.rest||c.film||c.woods?.film||c.woods?.shop||
    c.woods?.king||c.woods?.dash.time||p.action!=='idle'||!p.hp||c.lastFire===fire)return
  if(c.arrows.length||c.remaining.some(e=>e.attacking)){
    w.notice('Cannot rest during combat');return
  }
  w.locked=false;c.target=undefined;c.running=false
  p.vx=p.vz=w.slow=w.flash=w.messageTime=0
  c.rest=new Rest(w,fire,checkpoint)
  w.emit('restFire',fire)
}
