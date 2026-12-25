import {angle,distance,turn,wrap,sweepArc,offset} from '../motion.ts'
import {clear,travel} from '../chapter/geometry.ts'
import {fire,projectiles} from '../chapter/combat.ts'
import type {World} from '../world.ts'
import type {Beast} from './enemies.ts'
function think(w:World,e:Beast,dt:number){
  const p=w.player,c=w.chapter!,f=c.woods!,d=distance(p,e),s=e.spec,a=angle(e,p)
  e.elapsed+=dt;e.hit=Math.max(0,e.hit-dt*5);e.timer-=dt
  if(!e.hp)return
  if(e===f.king){f.guardian.update(w,e,dt);return}
  if(d>31)return
  const sees=clear(e,p,c.walls),step=(dir:number,speed:number)=>travel(e,dir,speed*dt,c.walls,c.bodies)
  const type=e.species,bow=type==='bow',tree=type==='wood'
  if(e.state==='stagger'||e.state==='recover'){
    if(e.state==='recover'&&e.wolf&&e.progress<.54)step(a+Math.PI,2.6)
    if(e.progress>=1)e.set('pursue')
    return
  }
  if(e.state==='wind'){
    if(e.duration-e.elapsed>.36)e.yaw=turn(e.yaw,a,dt*2.7)
    if(e.progress>=1){e.set('active',e.wolf?.43:s.active);if(bow&&sees)fire(w,e);else w.emit(tree?'ground':'light',e)}
    return
  }
  if(e.state==='active'){
    if(e.wolf)step(e.yaw,s.speed*2.05)
    const arc=(t:number)=>e.yaw+(2*t-1)*(tree?1.65:1.19)
    const slam=tree&&e.turn%2===0
    if(!bow&&!e.spent&&sees&&(e.wolf?d<1.41&&Math.abs(wrap(a-e.yaw))<1.2:
      slam?p.y<.42&&d<4.5:sweepArc(e,p,arc(e.progress-dt/e.duration),arc(e.progress),s.reach,.12))){
      Object.assign(s,{parry:!slam})
      w.incoming(e,slam?'slam':'sweep',e)
    }
    if(e.state==='active'&&e.progress>=1)e.set('recover',s.cooldown)
    return
  }
  if(e.state==='patrol'){
    if(!sees||d>s.detect){e.yaw+=dt*.25;return}
    e.set('pursue')
  }
  if(type==='shade'&&e.timer<=0&&sees&&d>3&&d<13&&!e.mark){
    const q=offset(p,a+1.85,1.95)
    if(clear(e,q,c.walls,e.radius)&&c.bodies.every(o=>distance(o,q)>o.radius+e.radius)){e.mark=q;e.timer=.87}
  }
  if(e.mark){
    if(e.timer<=0){
      if(clear(e,e.mark,c.walls,e.radius)&&c.bodies.every(o=>distance(e.mark!,o)>o.radius+e.radius))Object.assign(e,e.mark)
      e.mark=undefined;e.timer=6;e.yaw=angle(e,p);w.emit('raise',e)
    }
    return
  }
  e.yaw=turn(e.yaw,a,dt*4.3)
  if(!sees){
    if(d>19){e.set('patrol');return}
    for(const bias of [0,.65,-.65,1.28,-1.28])if(clear(e,offset(e,a+bias,1.2),c.walls,e.radius)){step(a+bias,s.speed);break}
    return
  }
  if(type==='alpha'&&e.timer<=0){
    e.timer=6;w.emit('chop',e)
    for(const wolf of c.remaining as Beast[])if(wolf.wolf&&distance(e,wolf)<14){wolf.flash=w.time+3;if(wolf.state==='patrol')wolf.set('pursue')}
  }
  if(type==='bandit'&&d<3.8&&e.timer<=0){
    e.timer=4.3;e.flash=w.time+.34
  }
  if(type==='bandit'&&e.flash>w.time){step(a+1.89,4.4);return}
  if(bow&&d<5&&e.elapsed<1.1){step(a+Math.PI,2.4);return}
  if(e.wolf&&d<7&&e.elapsed<.78&&e.flash<w.time){step(a+1.32,s.speed*.75);return}
  if(d>s.reach-.1){step(a,s.speed*(e.flash>w.time&&e.wolf?1.26:1));return}
  if(c.remaining.filter(o=>o.attacking).length>=2){step(a+1.65,1);return}
  if(Math.abs(wrap(a-e.yaw))<.3){
    e.turn++;e.set('wind',s.wind);w.emit(tree?'chop':'sweep',e)
  }
}
export function updateForest(w:World,dt:number){
  for(const e of w.chapter!.party as Beast[]){
    if(w.mode!=='escape'||w.chapter!.woods!.film)break
    const {x,z}=e
    think(w,e,dt);e.vx=(e.x-x)/dt;e.vz=(e.z-z)/dt
  }
  projectiles(w,dt)
}
