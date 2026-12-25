import type { Controls } from '../knight.ts'
import { clamp, distance, type Point } from '../motion.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import { route, sequence, type Lesson } from './echoConfig.ts'
import { clear } from './geometry.ts'
import { sites, type Block } from './layout.ts'
import { Soldier } from './soldier.ts'
import { Sparring } from './sparring.ts'

const slot='ironhold-echo-v1'
function load():{enabled:boolean;step:Lesson}{
  try{
    const data=JSON.parse(localStorage.getItem(slot)??localStorage.getItem('ironhold-tutorial-v1')??'{}')
    return {enabled:data.enabled!==false,step:sequence.includes(data.step)?data.step:'move'}
  }catch{return {enabled:true,step:'move'}}
}
export const preference=load()
export function configure(enabled:boolean,step=preference.step){
  Object.assign(preference,{enabled,step})
  try{localStorage.setItem(slot,JSON.stringify(preference))}catch{}
}
const order=(id:Lesson)=>sequence.indexOf(id)
export class Tutorial {
  id:Lesson='move'
  waiting=false
  age=0; check=0; replay=false
  targets:Soldier[]=[]
  spar?:Sparring
  private rolling=false
  private resumeLock=false
  stored?:number
  detected=0
  race=0
  passed=false
  hideRun=-1
  hitTime=0
  farewell={x:0,z:0}
  get training(){return !this.waiting&&order(this.id)>=order('follow')&&this.id!=='done'}
  get cover(){return this.id==='hide'||this.id==='sprint'}
  get open(){
    if(this.id!=='sprint')return 1
    if(this.race<0)return clamp((this.race+route.reopen)/.56)
    const t=this.race||this.age%route.repeat
    const clearance=.65
    const fall=t<route.deadline?1-(1-clearance)*t/route.deadline:
      clearance*clamp(1-(t-route.deadline)/.58)
    return this.race?fall:Math.max(fall,clamp((t-1.62)/.66))
  }
  static attach(w:World,replay=false){
    const c=w.chapter!
    if(!replay&&(!preference.enabled||preference.step==='done'||c.rested||c.completed>5||c.practice))return
    const t=c.echo=new Tutorial()
    t.replay=replay
    let step:Lesson=replay?'move':preference.step
    if(c.equipped){
      if(order(step)<order('gear')){c.echo=undefined;return}
      if(step==='gear')step='follow'
      c.gates.armoury=0
    }else if(order(step)>order('gear')&&!c.checkpoint)step='gear'
    t.enter(w,step)
    return t
  }
  private enter(w:World,id:Lesson){
    const c=w.chapter!,p=w.player
    const keepLock=w.locked&&this.targets.includes(c.target!)
    // Carry the lock lesson's targeting preference across the empty roll circle.
    if(id==='roll')this.resumeLock=keepLock
    if(keepLock){w.locked=false;c.target=undefined}
    if(this.stored!==undefined){
      w.wrath=this.stored;this.stored=undefined
      if(p.action==='wrath'){p.set('idle');w.emit('wrathCancel',p)}
    }
    this.targets=[];this.spar=undefined;this.rolling=false
    this.id=id;this.age=this.race=this.detected=0
    this.waiting=!c.equipped&&order(id)>order('gear')&&id!=='done'
    if(id==='done'){
      c.echo=undefined
    }else if(this.waiting){
      // Skipping equipment guidance must never grant or bypass the actual kit.
    }else if(id==='hide'){
      const guard=c.remaining.find(e=>e.home.id==='corridor')
      if(guard)Object.assign(guard,route.patrol,{waypoint:1,yaw:Math.PI/2})
    }else if(id==='parry'){
      this.spar=new Sparring()
      this.targets=[this.spar.guard]
      if(this.resumeLock)c.lock(w)
    }else if(id==='wrath'){
      this.stored=w.wrath;w.wrath=T.wrath.max
      p.stamina=Math.max(p.stamina,T.wrath.cost)
      this.targets=route.trio.map(q=>new Soldier('guard',q.x,q.z))
    }else if(id==='salute'){
      this.farewell={x:p.x+Math.sin(p.yaw)*1.65,z:p.z+Math.cos(p.yaw)*1.65}
    }else if(this.training&&id!=='roll'){
      this.targets=[new Soldier('guard',route.dummy.x,route.dummy.z)]
    }
    if(!this.replay)configure(preference.enabled,id)
    c.refresh(w);c.doors(w,0)
  }
  next(w:World,skip=false){
    if(this.id==='done')return
    this.check=skip?0:.64
    this.enter(w,sequence[order(this.id)+1])
    if(!skip)w.emit('click',w.player)
  }
  stop(w:World){
    this.enter(w,'done')
  }
  // Training collisions are local to the player's sweep. Low obstacles must
  // never obstruct the camera or become invisible full-height walls.
  obstacles(w:World):Block[]{
    const p=w.player,c=w.chapter!
    const section=(o:typeof route.rubble):Block=>({...o,kind:'door',area:'corridor'})
    if(this.id==='move'||this.id==='jump'){
      if(p.y<.38||this.id==='move')return [section(route.rubble)]
    }
    if(this.id==='crouch'||this.id==='jump'){
      const height=c.crouching&&p.action==='idle'?1.39:1.93
      if(height+p.y>route.clearance)return [section(route.grille)]
    }
    if(this.cover&&!this.passed)return [section(route.race)]
    return []
  }
  before(w:World,input:Controls,dt:number){
    const c=w.chapter!,p=w.player
    this.age+=dt;this.check=Math.max(0,this.check-dt)
    const a={...input}
    if(this.id==='crouch'&&Math.abs(p.z-route.grille.z)<p.radius+route.grille.d/2-.001){
      c.crouching=true
      a.jump=a.crouch=a.sprint=a.roll=a.attack=a.parry=false
    }
    if(this.cover||this.id==='crouch'||this.id==='jump'||this.id==='move'){
      a.attack=a.parry=a.lock=false
    }
    if(this.detected>0){a.x=a.z=0;a.jump=a.roll=false}
    if(this.id==='sprint'){
      if(this.race<0)this.race=Math.min(0,this.race+dt)
      else if(!this.passed&&(this.race>0||p.z<=route.raceStart)){
        this.race+=dt
        if(this.race>=route.deadline+.74){
          this.race=-route.reopen
          w.emit('gate',p);w.notice('Sprint on the rise',1.1)
        }
      }
      const sprinting=a.sprint&&!a.jump&&!a.roll&&p.action==='idle'&&!p.winded&&
        p.stamina>=T.knight.drain*dt&&Math.cos(a.yaw)*a.z+Math.sin(a.yaw)*a.x<-.1
      if(!this.passed&&p.z<=route.race.z+.55&&p.z>=route.race.z&&this.open>.65&&sprinting)this.passed=true
      if(this.passed&&p.z>route.race.z&&!sprinting){
        this.passed=false;p.z=route.race.z+p.radius+route.race.d/2
      }
      if(p.z>route.race.z+.65)this.passed=false
    }
    if(this.training){a.potion=false;if(this.id!=='wrath')a.wrath=false}
    return a
  }
  private stealth(w:World,dt:number){
    const c=w.chapter!,p=w.player
    const guards=c.remaining.filter(e=>e.home.id==='corridor')
    const guard=guards[0]
    if(this.detected>0){
      this.detected-=dt
      if(this.detected<=0){
        Object.assign(p,{x:1,z:109.35,yaw:Math.PI});p.set('idle');c.crouching=true
        for(const e of guards){
          Object.assign(e,e===guard?route.patrol:e.patrol[0],{waypoint:1,suspicion:0,unseen:0,yaw:e===guard?Math.PI/2:0,vx:0,vz:0});e.set('patrol')
        }
        this.age=0;this.hideRun=-1;this.detected=0;w.locked=false;c.target=undefined
      }
      return
    }
    if(guards.some(e=>e.state==='pursue'||e.attacking)){
      this.detected=.62;w.notice('Spotted',.65);return
    }
    if(this.age%route.repeat<dt)this.hideRun=-1
    if(this.hideRun<0&&this.age%route.repeat>1&&(!guard||Math.sin(guard.yaw)<-.65))
      this.hideRun=this.age
    if(p.z<=route.refuge.z&&p.x>.8&&!guards.some(e=>e.suspicion>.55))this.next(w)
  }
  after(w:World,dt:number){
    const p=w.player,c=w.chapter!
    if(this.waiting){
      if(c.equipped)this.enter(w,this.id)
      return
    }
    switch(this.id){
      case 'move':if(distance(p,route.meet)<1||p.z<route.meet.z&&Math.abs(p.x-1)<1.45)this.next(w);break
      case 'jump':
        if(p.action==='jump'&&p.y>=.38&&p.z<route.rubble.z)this.next(w)
        else if(p.action!=='jump'&&p.z<route.rubble.z+.56)p.z=route.rubble.z+.56
        break
      case 'crouch':if(c.crouching&&p.z<=route.grille.z-.52)this.next(w);break
      case 'hide':this.stealth(w,dt);break
      case 'sprint':if(this.passed&&p.z<route.race.z-.15)this.next(w);break
      case 'gear':if(c.equipped)this.next(w);break
      case 'follow':if(c.equipped&&distance(p,route.circle)<1.45)this.next(w);break
      case 'block':if(p.action==='block'&&p.elapsed>.24)this.next(w);break
      case 'lock':if(w.locked&&c.target===this.targets[0])this.next(w);break
      case 'roll':
        // Wait for the player's accepted roll to finish before spawning the instructor.
        if(p.action==='roll'&&p.elapsed===0)this.rolling=true
        if(this.rolling&&p.action!=='roll')this.next(w)
        break
      case 'parry':if(this.spar!.update(w,dt))this.next(w);break
      case 'salute':
        if(this.age>2.65&&this.age-dt<=2.65)w.notice('Your strength was never taken. Only forgotten.',3)
        if(this.age>(this.replay?5.7:3.85))this.next(w)
        break
    }
  }
  hit(w:World,target:Soldier,action:string){
    w.emit(action==='heavy'?'crush':'hit',target);this.hitTime=w.time
    if(action===this.id)this.next(w)
  }
  burst(w:World){
    if(this.id!=='wrath')return
    this.targets=this.targets.filter(e=>{
      if(distance(w.player,e)>T.wrath.radius||!clear(w.player,e,w.chapter!.walls))return true
      e.hp=0;w.emit('crush',e);return false
    })
    if(!this.targets.length)this.next(w)
    else {w.wrath=T.wrath.max;w.notice('Move closer',1.5)}
  }
  goal(w:World):Point{
    switch(this.id){
      case 'move':return route.meet
      case 'jump':return route.rubble
      case 'crouch':return {x:1,z:route.grille.z}
      case 'hide':return route.refuge
      case 'sprint':return route.race
      case 'gear':return w.chapter!.key?sites.stand:sites.key
      case 'follow':return route.circle
      case 'roll':return route.dummy
      case 'salute':return this.farewell
      default:return this.targets[0]??route.circle
    }
  }
}
