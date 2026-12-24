import { angle, distance, offset, sweepArc, turn, wrap } from '../motion.ts'
import type { World } from '../world.ts'
import { tactics } from './enemies.ts'
import { clear, travel } from './geometry.ts'
import { fire, projectiles } from './combat.ts'
import type { Soldier } from './soldier.ts'
import { watch } from './stealth.ts'
import { route } from './echoConfig.ts'

function think(w:World,e:Soldier,dt:number){
  const c=w.chapter!,p=w.player,s=e.spec
  const ranged=e.kind==='archer',gap=distance(e,p),dir=angle(e,p)
  const sees=clear(e,p,c.walls),prev=e.progress
  e.elapsed+=dt;e.hit=Math.max(0,e.hit-dt*5)
  const aim=(a:number)=>e.yaw=turn(e.yaw,a,tactics.turn*dt)
  const step=(a:number,speed:number)=>travel(e,a,speed*dt,c.walls,c.bodies)
  if(e.state==='dead')return
  const watchman=e.home.id==='corridor'
  if(watchman&&c.echo&&!c.echo.waiting&&c.echo.id!=='gear'){
    if(c.echo.id==='hide'){
      if(watch(w,e,dt,sees)||e.state==='pursue')return
    }else if(e.state!=='patrol'){e.set('patrol');e.suspicion=0}
  }else if(watchman&&watch(w,e,dt,sees))return
  if(e.state==='patrol'){
    if(!watchman&&sees&&gap<=s.detect)e.set('pursue')
    else{
      const target=c.echo?.id==='hide'&&e===c.party[0]&&e.waypoint===1?route.lookout:e.patrol[e.waypoint]
      if(distance(e,target)<.24)e.waypoint=1-e.waypoint
      else{
        aim(angle(e,target))
        if(Math.abs(wrap(e.yaw-angle(e,target)))<.5)step(e.yaw,s.speed*tactics.patrol)
      }
      return
    }
  }
  if(e.state==='wind'){
    if(e.duration-e.elapsed>tactics.commit)aim(dir)
    if(e.progress>=1){
      e.set('active',s.active)
      if(ranged)fire(w,e)
      else w.emit(e.kind==='heavy'?'heavy':'light',e)
    }
    return
  }
  if(e.state==='active'){
    if(!ranged&&!e.spent&&sees){
      const arc=(u:number)=>e.yaw+(u*2-1)*tactics.swordArc
      if(sweepArc(e,p,arc(prev),arc(e.progress),s.reach,.1))w.incoming(e,'sweep',e)
    }
    if(e.state==='active'&&e.progress>=1)e.set('recover',s.cooldown)
    return
  }
  if(e.state==='recover'||e.state==='stagger'){
    if(e.progress>=1)e.set('pursue')
    return
  }
  if(gap>s.detect*1.9){e.set('patrol');return}
  const slots=c.party.filter(o=>o.kind!=='archer'&&o.attacking).length
  if(sees&&gap<=s.reach&&(ranged||slots<tactics.maxMelee)){
    aim(dir)
    if(Math.abs(wrap(dir-e.yaw))<.28){
      e.set('wind',s.wind)
      w.emit(ranged?'raise':e.kind==='heavy'?'chop':'sweep',e)
    }
    return
  }
  // Steer around a crate, a corner or a fellow guard before resuming pursuit.
  if(gap<2.85&&!ranged&&slots>=tactics.maxMelee){aim(dir);return}
  let best=Infinity,heading=dir
  for(const bias of [0,.65,-.65,1.24,-1.24,1.63,-1.63]){
    const q=offset(e,dir+bias,Math.min(1.15,gap))
    if(!clear(e,q,c.walls,e.radius-.015))continue
    if(c.party.some(o=>o!==e&&o.hp&&distance(q,o)<o.radius+e.radius))continue
    const score=distance(q,p)+(clear(q,p,c.walls)?0:1)
    if(score<best){heading=dir+bias;best=score}
  }
  aim(heading)
  step(heading,s.speed)
}
export function updateParty(w:World,dt:number){
  for(const e of w.chapter!.party){
    if(w.mode!=='escape')return
    const {x,z}=e
    think(w,e,dt)
    e.vx=(e.x-x)/dt;e.vz=(e.z-z)/dt
  }
  projectiles(w,dt)
}
