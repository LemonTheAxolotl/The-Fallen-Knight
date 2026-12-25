import {angle,distance,offset,sweepArc,turn,wrap} from '../motion.ts'
import {clear,travel} from '../chapter/geometry.ts'
import type {World} from '../world.ts'
import {Beast} from './enemies.ts'
export const moves={
  sweep:['Spear sweep',1.15,.44,1.45,25],slam:['Spear crash',1.33,.35,1.72,35],
  rush:['Charge',1.2,.76,1.66,28],stomp:['Stomp',1.3,.4,1.55,30],
  roots:['Thorn eruption',1.5,.38,1.7,24],call:['Call of the pack',1.5,.45,1.74,0],
  wave:['Jump the wave',1.42,1.7,1.5,25],burst:['Blight explosion',1.62,.54,1.95,35]
} as const
type Move=keyof typeof moves
const patterns:Move[][]=[
  ['sweep','slam','rush','stomp'],
  ['call','roots','sweep','rush','slam','sweep'],
  ['wave','sweep','burst','rush','roots','slam','sweep']
]
export class Guardian{
  phase=1;index=0;combo=0;summon=0;broken=false;collapse=0
  move:Move='sweep'
  marks:{x:number,z:number}[]=[]
  get label(){return moves[this.move][0]+(this.combo?' × '+(1+this.combo):'')}
  radius(e:Beast){return this.move==='wave'?18*e.progress:this.move==='stomp'?4.9:this.move==='burst'?6:2}
  wind(w:World,e:Beast,m:Move,chain=false){
    this.move=m
    e.set('wind',chain?.79:moves[m][1]*(1-.045*(this.phase-1)))
    this.marks=m==='roots'?[0,-3.8,3.8].map(x=>({x:w.player.x+x,z:w.player.z})):[]
    w.emit(m==='sweep'?'sweep':'chop',e)
  }
  update(w:World,e:Beast,dt:number){
    const p=w.player,c=w.chapter!,a=angle(e,p),gap=distance(e,p)
    const phase=e.hp<=360?3:e.hp<=840?2:1
    this.summon=Math.max(0,this.summon-dt)
    if(e.state==='stagger'){this.combo=0;if(e.progress>=1)e.set('pursue');return}
    if(e.state==='recover'){
      if(e.progress>=1){
        if(this.combo){this.combo--;this.wind(w,e,'sweep',true)}
        else e.set('pursue')
      }
      return
    }
    if(!e.attacking){
      if(this.phase!==phase){this.phase=phase;this.index=0;w.emit('ground',e)}
      const list=patterns[this.phase-1]
      let m=list[this.index%list.length]
      if(m==='call'&&(this.summon||c.remaining.length>1))m='roots'
      e.yaw=turn(e.yaw,a,dt*2.8)
      if(gap>(m==='rush'?9:['call','wave','roots'].includes(m)?30:3.67))
        travel(e,a,dt*(2.45+this.phase*.44),c.walls,c.bodies)
      else if(Math.abs(wrap(a-e.yaw))<.4&&c.remaining.filter(o=>o.attacking).length<2){
        this.index++;this.combo=m==='sweep'?this.phase-1:0;this.wind(w,e,m)
      }
      return
    }
    const m=this.move,s=moves[m]
    if(e.state==='wind'){
      if(e.duration-e.elapsed>.48)e.yaw=turn(e.yaw,a,dt*1.75)
      if(e.progress>=1){
        e.set('active',s[2]);w.emit(m==='sweep'?'heavy':'ground',e)
        if(m==='burst'&&!this.broken){this.broken=true;this.collapse=w.time}
        if(m==='call'){
          this.summon=32
          for(const side of [-1,1]){
            const q=offset({x:0,z:-561},side*1.57,8)
            c.party.push(new Beast('wolf',q.x,-q.z,'pack','pack'+side))
          }
        }
      }
      return
    }
    if(m==='rush')travel(e,e.yaw,dt*14,c.walls,c.bodies)
    const arc=(t:number)=>e.yaw+3.48*(t-.5)
    const hit=m==='sweep'?sweepArc(e,p,arc(e.progress-dt/e.duration),arc(e.progress),5,.18):
      m==='slam'?e.progress>.25&&sweepArc(e,p,e.yaw-.19,e.yaw+.19,5,.32):
      m==='rush'?gap<1.98:m==='wave'?Math.abs(gap-this.radius(e))<.53&&p.y<.4:
      m==='roots'?this.marks.some(q=>distance(q,p)<2):m!=='call'&&gap<this.radius(e)&&(m!=='stomp'||p.y<.4)
    if(hit&&!e.spent&&clear(e,p,c.walls)){
      Object.assign(e.spec,{damage:s[4],parry:m==='sweep'})
      w.incoming(e,m==='sweep'?'sweep':m==='slam'?'chop':m==='rush'?'dash':'slam',e)
    }
    if(e.state==='active'&&e.progress>=1)e.set('recover',this.combo?.17:s[3])
  }
}
