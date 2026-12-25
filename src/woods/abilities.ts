import {direction,forward,distance,smooth} from '../motion.ts'
import {clear} from '../chapter/geometry.ts'
import type {Controls} from '../knight.ts'
import type {World} from '../world.ts'
export const dash={reach:5,cost:30,cooldown:8,duration:.25}
export class Dash{
  wait=0;time=0;yaw=0;origin={x:0,z:0}
  step(w:World,c:Controls,dt:number){
    const p=w.player,f=w.chapter!.woods!
    this.wait=this.wait<=dt+1e-9?0:this.wait-dt
    if(!this.time&&c.dash&&f.data.dash&&!this.wait&&['idle','block'].includes(p.action)){
      this.yaw=c.x||c.z?direction(c.x,c.z,c.yaw):c.yaw
      const v=forward(this.yaw,dash.reach),end={x:p.x+v.x,z:p.z+v.z}
      if(!clear(p,end,w.chapter!.walls,p.radius)||w.chapter!.remaining.some(e=>distance(end,e)<e.radius+p.radius)){
        w.notice('Path blocked');return false
      }
      if(!p.pay(dash.cost)){w.notice('Need stamina');return false}
      this.origin={x:p.x,z:p.z};this.wait=dash.cooldown;this.time=dash.duration
      p.set('idle');w.emit('roll',p);w.emit('perfect',p)
    }
    if(!this.time)return false
    this.time=this.time<=dt+1e-9?0:this.time-dt
    const v=forward(this.yaw,dash.reach*smooth(1-this.time/dash.duration))
    p.x=this.origin.x+v.x;p.z=this.origin.z+v.z
    if(!this.time&&!f.data.trained&&distance(this.origin,{x:0,z:-402})<9){
      f.data.trained=true;f.save(w);w.notice('Spectral Dash mastered',2)
    }
    return true
  }
}
