import { angle, clamp, distance, turn, wrap } from '../motion.ts'
import type { World } from '../world.ts'
import type { Soldier } from './soldier.ts'
import { travel, clear } from './geometry.ts'

export const sense={halfAngle:.86,quietRange:.41,footfall:2.4,sprint:10,quiet:.65,search:3.6}

// The prison watch can only pursue a confirmed sighting. Once contact is
// broken, search the last known position, never the hidden player's position.
export function watch(w:World,e:Soldier,dt:number,line:boolean){
  const c=w.chapter!,p=w.player,d=distance(e,p)
  const noise=c.crouching?sense.quiet:c.running?sense.sprint:sense.footfall
  const heard=line&&d<noise&&Math.hypot(p.vx,p.vz)>.1
  const seen=line&&(d<1.27||(Math.abs(wrap(angle(e,p)-e.yaw))<sense.halfAngle&&d<e.spec.detect*(c.crouching?sense.quietRange:1)))
  if(e.attacking||e.state==='recover'||e.state==='stagger')return false
  if(seen||heard){
    e.memory={x:p.x,z:p.z};e.unseen=0
    if(e.state==='patrol'){e.set('investigate');e.suspicion=.12}
    if(seen)e.suspicion=clamp(e.suspicion+dt*(d<2?2.5:c.crouching?.64:1.15))
    else e.suspicion=Math.max(e.suspicion,.28)
    if(e.suspicion>=1&&e.state!=='pursue')e.set('pursue')
  }else e.unseen+=dt
  if(e.state==='pursue'){
    if(line&&d<e.spec.detect*1.25&&e.unseen<.7)return false
    e.set('investigate');e.suspicion=.8
  }
  if(e.state!=='investigate')return false
  if(e.unseen>sense.search){
    e.suspicion=0;e.set('patrol');return false
  }
  if(e.unseen>.35)e.suspicion=Math.max(.08,e.suspicion-dt*.43)
  const a=angle(e,e.memory)
  e.yaw=turn(e.yaw,a,dt*2.6)
  if(distance(e,e.memory)>1.2&&Math.abs(wrap(a-e.yaw))<.45&&clear(e,e.memory,c.walls))
    travel(e,a,dt*1.33,c.walls,c.bodies)
  return true
}
