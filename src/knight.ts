import { Body, angle, clamp, direction, dummy, move, smooth, sweep, turn } from './motion.ts'
import { T, type Strike } from './tuning.ts'
import type { World } from './world.ts'
import { sweepArc } from './motion.ts'
import { clear } from './chapter/geometry.ts'
import { hurtSoldier } from './chapter/combat.ts'
import { bareStrike, unarmed } from './chapter/equipment.ts'

export function neutral() {
  return {x:0,z:0, yaw:Math.PI, roll:false,jump:false,attack:false,held:false,block:false,
    sprint:false, crouch:false, parry:false, potion:false,lock:false, interact:false, wrath:false,dash:false}
}
export type Controls = ReturnType<typeof neutral>
type Action = Strike|'kick'|'idle'|'jump'|'roll'|'block'|'parry'|'charge'|'drink'|'hurt'|'dead'|'wrath'|'wrathRecovery'
const K=T.knight, R=T.roll
export class Knight extends Body {
  maxHP=100;maxStamina=100;capacity=3;bonus=0
  hp:number=K.hp; stamina:number=K.stamina; potions:number=K.potions
  action:Action='idle'; elapsed=0; duration=1; regenDelay=0; hit=0; buff=0
  rollDir=0; stoppedAt=-1; queued=false; connected=false; winded=false
  constructor(){super(0,7,Math.PI,T.radius)}
  get progress() {
    if(this.action==='roll' && this.stoppedAt>=0){
      const t=this.stoppedAt/R.duration
      return t+(1-t)*clamp((this.elapsed-this.stoppedAt)/(this.duration-this.stoppedAt))
    }
    return clamp(this.elapsed/this.duration)
  }
  get ready(){return this.action==='charge' && this.progress>=1}
  set(a:Action,d=1){
    this.action=a; this.elapsed=0; this.duration=d; this.y=0
    this.queued=false; this.connected=false; this.stoppedAt=-1
  }
  pay(amount:number){
    if(this.stamina+1e-8<amount) return false
    this.stamina=Math.max(0,this.stamina-amount)
    this.regenDelay=K.delay
    return true
  }
  update(w:World,c:Controls,dt:number) {
    const p=this, b=w.boss
    const prisoner=w.chapter?.equipped===false
    if(prisoner){
      const chapter=w.chapter!
      c={...c,block:false,wrath:false,potion:false}
      if(c.crouch)chapter.crouching=!chapter.crouching
      if(c.sprint||c.roll||c.jump)chapter.crouching=false
      chapter.running=c.sprint&&!p.winded&&p.action==='idle'&&!!(c.x||c.z)
    }
    const before=p.elapsed
    p.hit=Math.max(0,p.hit-dt*5)
    p.buff=Math.max(0,p.buff-dt)
    p.elapsed+=dt
    p.regenDelay=Math.max(0,p.regenDelay-dt)
    const casting=c.wrath && w.inCombat && w.wrath===T.wrath.max && !w.wrathImpact&&!w.chapter?.woods?.spent
    const spending=c.roll||c.attack||casting||(c.sprint&&!p.winded&&(c.x!==0||c.z!==0))
    if(p.regenDelay<=0 && !['block','charge','drink','wrath'].includes(p.action) && !c.block && !spending) {
      p.stamina=Math.min(p.maxStamina,p.stamina+K.regen*dt)
    }
    if(!c.sprint || p.stamina>20) p.winded=false
    const solids=w.mode==='practice' ? w.props : b.hp>0 && w.mode!=='won' ? [b] : []
    const moving=c.x!==0 || c.z!==0
    const pace=Math.min(1,Math.hypot(c.x,c.z))
    const moveYaw=moving?direction(c.x,c.z,c.yaw):c.yaw
    const face=w.locked?angle(p,w.target):c.yaw
    const advance=(yaw:number,s:number)=>w.exploring?w.chapter!.move(w,yaw,s):move(p,yaw,s,solids)
    const tired=()=>w.notice('Need stamina')
    function swing(a:Strike) {
      if(prisoner){
        const kind=a==='heavy'?'heavy':'light',s=unarmed[kind]
        if(!p.pay(s.cost)){p.set('idle');tired();return}
        p.set(kind,s.duration);w.emit('fist',p);return
      }
      if(!p.pay(T[a].cost)){ p.set('idle'); tired(); return }
      p.set(a,T[a].duration)
      w.emit(a==='heavy'?'heavy':'light',p)
    }
    if(p.action==='roll'){
      if(c.attack && p.elapsed>=p.duration-R.queue-1e-8) p.queued=true
      if(p.stoppedAt<0){
        const x=p.x,z=p.z,travel=R.distance*(smooth(p.progress)-smooth(before/R.duration))
        advance(p.rollDir,travel)
        // A head-on collision shortens the recovery. Preserve the current
        // pose and the absolute invulnerability times while planting the feet.
        if(travel>0 && Math.hypot(p.x-x,p.z-z)<travel*.08){
          p.stoppedAt=p.elapsed
          p.duration=clamp(p.elapsed+R.plant,R.minimum,R.duration)
        }
      }
      if(p.progress>.71) p.yaw=turn(p.yaw,face,dt*18)
      if(p.elapsed+1e-8>=p.duration) {
        if(p.queued) swing('rising')
        else p.set('idle')
      }
      return
    }
    if(p.action==='jump'){
      p.y=4*K.jumpHeight*p.progress*(1-p.progress)
      if(moving) advance(moveYaw,K.walk*dt)
      p.yaw=turn(p.yaw,w.locked?face:moveYaw,dt*9)
      if(p.progress>=1) {p.set('idle'); w.emit('land',p)}
      return
    }
    if(prisoner&&(p.action==='light'||p.action==='heavy'||p.action==='kick')){
      const s=bareStrike(p.action,w.chapter!.club),t=p.progress
      if(t<.26)p.yaw=turn(p.yaw,face,dt*11)
      advance(p.yaw,s.advance*(smooth(t/.45)-smooth(before/p.duration/.45)))
      if(!p.connected&&t>=.34&&before/p.duration<=.52){
        const foe=w.chapter!.remaining.find(e=>sweepArc(p,e,p.yaw-s.arc,p.yaw+s.arc,s.reach,.08)&&clear(p,e,w.chapter!.walls))
        if(foe){
          p.connected=true
          hurtSoldier(w,foe,s.damage,p.action==='light'?'light':'heavy')
        }
      }
      if(t>=1)p.set('idle')
      return
    }
    if(p.action==='light'||p.action==='heavy'||p.action==='rising'){
      const s=T[p.action], t=p.progress, last=before/p.duration
      if(t<T.blade.start) p.yaw=turn(p.yaw,face,dt*12)
      advance(p.yaw,s.advance*(smooth(t/.46)-smooth(last/.46)))
      const target=w.mode==='practice'?dummy:b
      if(!p.connected && (w.mode==='practice'||w.inCombat) && t>=T.blade.start && last<=T.blade.end) {
        const arc=(u:number)=>p.yaw+s.arc*(2*clamp((u-T.blade.start)/(T.blade.end-T.blade.start))-1)
        if(w.mode==='escape'&&w.chapter){
          const echo=w.chapter.echo
          const foe=(echo?.training?echo.targets:w.chapter.remaining).find(e=>sweepArc(p,e,arc(last),arc(t),s.reach,T.blade.width)&&clear(p,e,w.chapter!.walls))
          if(foe){
            p.connected=true
            if(echo?.training)echo.hit(w,foe,p.action)
            else hurtSoldier(w,foe,s.damage+p.bonus,p.action==='heavy'?'heavy':'light')
          }
        }else if(sweep(p,target,arc(last),arc(t),s.reach,T.blade.width)){
          p.connected=true
          const counter=p.buff>0
          p.buff=0
          w.strike(s.damage*(counter?R.multiplier:1),p.action==='heavy',counter)
        }
      }
      if(t>=1) p.set('idle')
      return
    }
    if(p.action==='charge') {
      p.yaw=turn(p.yaw,face,dt*13)
      if(moving) advance(moveYaw,1.8*dt*pace)
      if(before<T.charge && p.ready) w.emit('ready',p)
      if(!c.held) swing(p.ready?'heavy':'light')
      return
    }
    if(p.action==='wrath'){
      if(p.elapsed+1e-8>=p.duration){
        p.set('wrathRecovery',T.wrath.recovery)
        w.unleash()
      }
      return
    }
    if(p.action==='drink' || p.action==='hurt'||p.action==='parry'||p.action==='wrathRecovery') {
      if(p.progress>=1) {
        if(p.action==='drink' && p.hp>0){
          p.hp=Math.min(p.maxHP,p.hp+K.heal); w.emit('healed',p)
        }
        p.set('idle')
      }
      return
    }
    if(p.action==='block'&&!c.block) p.set('idle')
    if(casting){
      if(p.pay(T.wrath.cost)){
        p.set('wrath',T.wrath.wind); w.emit('wrathStart',p)
        return
      }
      w.notice('Wrath needs 50 stamina')
    }
    if(c.roll) {
      if(p.pay(R.cost)){
        p.rollDir=moving?moveYaw:w.locked?face+Math.PI:c.yaw
        p.set('roll',R.duration); w.emit('roll',p)
        return
      }
      tired()
    }
    if(c.jump){p.set('jump',K.jump); w.emit('jump',p); return}
    if(c.parry){
      if(prisoner){
        if(p.pay(unarmed.kick.cost)){p.set('kick',unarmed.kick.duration);w.emit('fist',p)}
        else tired()
      }else{p.set('parry',K.miss);w.emit('raise',p)}
      return
    }
    if(c.potion && p.potions>0 && p.hp<p.maxHP){
      p.potions--; p.set('drink',K.drink); w.emit('drink',p); return
    }
    if(c.attack && !c.block){
      if(p.stamina>=(prisoner?unarmed.light.cost:T.light.cost)) {
        p.set('charge',T.charge)
        if(!c.held) swing('light')
        return
      }
      tired()
    }
    if(c.block && p.stamina>0 && p.action!=='block') p.set('block')
    const guarding=p.action==='block'
    p.yaw=turn(p.yaw,w.locked||guarding ? face : moveYaw,dt*12)
    if(moving) {
      const sprint=c.sprint && !guarding && !p.winded
      if(sprint && !p.pay(K.drain*dt)) p.winded=true
      advance(moveYaw,dt*pace*(w.chapter?.crouching?1.86:guarding?K.blockSpeed:sprint&&!p.winded?K.sprint:K.walk))
    }
  }
}
