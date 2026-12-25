import { angle, clamp, distance, forward, offset, wrap, type Point } from '../motion.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import { clear } from './geometry.ts'
import { ground } from './layout.ts'
import { tactics } from './enemies.ts'
import { award } from './loot.ts'
import type { Soldier } from './soldier.ts'

export function hurtSoldier(w:World,e:Soldier,amount:number,style:'light'|'heavy'|'wrath'){
  if(!e.hp||w.mode!=='escape')return
  const p=w.player
  const shield=e.shield&&Math.abs(wrap(angle(e,p)-e.yaw))<tactics.shieldArc
  if(shield&&style==='light'){
    w.emit('block',e);w.notice('Shield  ·  Use a heavy strike');return
  }
  if(style!=='wrath'){
    if(p.buff>0){amount*=T.roll.multiplier;p.buff=0;w.notice('Counter  ·  '+amount)}
    w.chargeWrath(T.wrath[style])
    w.emit(style==='heavy'?'crush':'hit',offset(e,angle(e,p),e.radius))
  }
  e.hp=Math.max(0,e.hp-amount);e.hit=1
  if(e.home.id==='corridor'){
    e.suspicion=1;e.memory={x:p.x,z:p.z};e.unseen=0
    if(e.state==='patrol'||e.state==='investigate')e.set('pursue')
  }
  if(!e.hp){
    w.kills++
    e.set('dead',tactics.death)
    if(w.chapter?.woods)w.chapter.woods.defeat(w,e as import('../woods/enemies.ts').Beast)
    else award(w,e)
  }else if(w.chapter?.woods){
    if(e===w.chapter.woods.king)return
    if(e.kind==='heavy'&&style==='heavy')e.set('stagger',.83)
    else if(!e.attacking&&e.spec.hp<200)e.set('stagger',.19)
  }else if(shield||style==='wrath'||(e.kind!=='heavy'&&style==='heavy'&&!e.attacking)){
    e.set('stagger',shield?1.04:.53)
  }
}

export type Arrow=Point & {yaw:number;life:number;spent:boolean;source:Soldier;y:number;vy:number}
export function fire(w:World,e:Soldier){
  const y=ground(e.z)+1.32
  const vy=(ground(w.player.z)+.82-y)*tactics.arrowSpeed/Math.max(1,distance(e,w.player))
  w.chapter!.arrows.push({x:e.x,z:e.z,y,vy,source:e,yaw:e.yaw,life:tactics.arrowLife,spent:false})
  w.emit('light',e)
}
export function projectiles(w:World,dt:number){
  const c=w.chapter!,p=w.player
  c.arrows=c.arrows.filter(a=>{
    if(w.mode!=='escape'||(a.life-=dt)<=0)return false
    const v=forward(a.yaw,dt*tactics.arrowSpeed)
    const end={x:a.x+v.x,z:a.z+v.z}
    if(!clear(a,end,c.walls,tactics.arrowRadius))return false
    const t=clamp(((p.x-a.x)*v.x+(p.z-a.z)*v.z)/(v.x*v.x+v.z*v.z))
    const y=a.y+a.vy*dt*t-ground(p.z)-p.y
    if(y>=0&&y<=1.83&&Math.hypot(a.x+v.x*t-p.x,a.z+v.z*t-p.z)<=p.radius+tactics.arrowRadius){
      w.incoming(a,'sweep',a.source,a.yaw+Math.PI)
      return false
    }
    a.x=end.x;a.z=end.z;a.y+=a.vy*dt
    return a.y>ground(a.z)
  })
}
