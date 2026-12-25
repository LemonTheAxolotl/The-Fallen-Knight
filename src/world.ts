import { T, type Attack } from './tuning.ts'
import { angle, bell, distance, dummy, offset, wrap, type Point } from './motion.ts'
import { Knight, type Controls } from './knight.ts'
import { Executioner } from './executioner.ts'

import { Chapter } from './chapter/chapter.ts'
import type { Save } from './chapter/checkpoints.ts'
import type { Soldier } from './chapter/soldier.ts'
import { tactics } from './chapter/enemies.ts'
import { hurtSoldier } from './chapter/combat.ts'
import { clear } from './chapter/geometry.ts'

export type Mode = 'practice'|'intro'|'duel'|'lost'|'won'|'results'|'escape'
export type Cue = {name:string,x:number,z:number}
export class World {
  player=new Knight()
  boss=new Executioner()
  chapter?:Chapter
  campaign(save?:Save,cinematic=true){
    Object.assign(this,new World())
    this.mode='escape'
    this.boss.z=-2
    if(save){this.time=save.playtime??0;this.kills=save.kills??0;this.deaths=save.deaths??0;this.stats.perfect=save.perfect??0}
    this.chapter=new Chapter(this,save,cinematic)
  }
  get target(){return this.chapter?.target??this.boss}
  get exploring(){return !!this.chapter&&(this.mode==='escape'||this.mode==='won')}
  get inCombat(){return this.mode==='escape'||this.mode==='duel'}
  props=[dummy,bell]
  mode:Mode='practice'
  locked=false
  time=0; fightTime=0; endTime=0; slow=0; flash=0
  lastHit:Attack='chop'
  stats={damage:0,perfect:0,parries:0}
  kills=0;deaths=0
  wrath=0
  wrathImpact?:Point & {time:number,yaw:number}
  message=''; messageTime=0
  wave?:Point & {r:number;spent:boolean}
  crack?:Point
  events:Cue[]=[]
  emit(name:string,p:Point){this.events.push({name,x:p.x,z:p.z})}
  notice(text:string,duration=.86){this.message=text;this.messageTime=duration}
  get nearby(){return this.mode==='practice' && distance(this.player,bell)<2.25}
  get fighting(){return this.mode==='intro'||this.mode==='duel'}
  start(){
    Object.assign(this,new World())
    this.mode='intro'; this.locked=true
    this.player.z=4.3; this.boss.z=-2
    this.emit('bell',bell); this.emit('intro',this.boss)
  }
  chargeWrath(amount:number){
    if(this.chapter?.woods?.spent)return
    if(this.chapter?.equipped!==false&&this.inCombat&&(this.mode==='escape'||!this.wrathImpact))
      this.wrath=Math.max(0,Math.min(T.wrath.max,this.wrath+amount))
  }
  unleash(){
    if(!this.inCombat||this.wrathImpact||this.chapter?.equipped===false)return
    const {x,z,yaw}=this.player
    // The impact also marks the single cast as spent, even on a miss.
    this.wrathImpact={x,z,yaw,time:this.time}
    this.wrath=0
    if(this.chapter?.woods?.king)this.chapter.woods.spent=true
    this.emit('wrathImpact',this.player)
    if(this.chapter?.echo?.training){this.chapter.echo.burst(this);return}
    if(this.mode==='escape'&&this.chapter){
      for(const e of this.chapter.remaining){
        if(distance(this.player,e)<=T.wrath.radius&&clear(this.player,e,this.chapter.walls))
          hurtSoldier(this,e,T.wrath.damage,'wrath')
      }
    }else if(distance(this.player,this.boss)<=T.wrath.radius)this.damageBoss(T.wrath.damage)
  }
  strike(amount:number, heavy:boolean,counter:boolean){
    const b=this.boss, p=this.player
    const target=this.mode==='practice'?dummy:b
    this.emit(heavy?'crush':'hit',offset(target,angle(target,p),target.radius))
    if(counter) this.notice('Counter  ·  '+amount)
    if(this.mode==='practice'){
      this.notice((heavy?'Heavy strike':'Quick strike')+'  ·  '+amount,.72); return
    }
    if(this.mode!=='duel') return
    this.chargeWrath(heavy?T.wrath.heavy:T.wrath.light)
    this.damageBoss(amount)
  }
  private damageBoss(amount:number){
    const b=this.boss
    b.hp=Math.max(0,b.hp-amount); b.hit=1
    if(b.hp===0){
      b.set('dead',1.75)
      this.mode='won'; this.locked=false; this.wave=undefined; this.slow=0
      this.emit('victory',b); this.emit('gate',{x:0,z:-12})
      this.messageTime=0
    }
  }
  // Call only after contact. One token travels with each swing or wave.
  incoming(token:{spent:boolean}, kind:Attack,foe?:Soldier,bearing?:number){
    if(this.chapter?.rest||token.spent || (foe?this.mode!=='escape':this.mode!=='duel')) return
    token.spent=true
    if(this.chapter?.woods?.dash.time)return
    const p=this.player, b=this.boss, k=T.knight, r=T.roll
    if(p.action==='roll' && p.elapsed+1e-9>=r.safe && p.elapsed<r.unsafe-1e-9) {
      if(p.elapsed<r.perfectEnd-1e-9){
        this.stats.perfect++
        this.chargeWrath(T.wrath.perfect)
        p.buff=r.buff
        this.slow=r.slowTime
        this.emit('perfect',p); this.notice('Perfect dodge',1)
      }
      return
    }
    const front=Math.abs(wrap((bearing??angle(p,foe??b))-p.yaw))<k.blockArc
    if((foe?foe.spec.parry:kind==='sweep') && front && p.action==='parry' && p.elapsed<k.parry){
      this.stats.parries++
      if(foe)foe.set('stagger',tactics.stagger)
      else b.set('stagger',T.boss.stagger)
      p.set('idle')
      this.chargeWrath(T.wrath.parry)
      this.emit('parry',p); this.notice('Parried')
      return
    }
    if(front && p.action==='block' && (kind==='chop'||kind==='sweep')){
      const cost=foe?.spec.drain??T[kind].drain
      if(p.stamina<=cost){
        p.pay(p.stamina); p.set('hurt',k.guardBreak)
        this.notice('Guard broken'); this.emit('break',p)
      }else{p.pay(cost); this.emit('block',p)}
      return
    }
    const damage=Math.min(p.hp,foe?.spec.damage??T[kind].damage)
    if(this.chapter)this.chapter.lastEnemy=foe?.spec.name??''
    this.lastHit=kind
    p.hp-=damage; this.stats.damage+=damage
    p.hit=1
    this.flash=.42; this.messageTime=0
    this.chargeWrath(p.action==='wrath'?-T.wrath.interrupt:-T.wrath.hurt)
    if(p.action==='wrath') {this.notice('Wrath interrupted');this.emit('wrathCancel',p)}
    else if(p.action==='roll') this.notice(p.elapsed<r.safe?'Rolled too late':'Rolled too early')
    else if(p.action==='parry') this.notice(!front?'Hit from behind':kind==='sweep'?'Parried too early':'Only sweeps can be parried')
    else if(p.action==='block') this.notice(front?'Unblockable':'Hit from behind')
    this.emit('hurt',p)
    if(p.hp===0) {
      this.deaths++
      this.chapter?.syncStats(this)
      p.set('dead',1.14); this.mode='lost'; this.locked=false
      this.wave=undefined; this.slow=0; this.emit('defeat',p)
    }else p.set('hurt',k.hurt)
  }
  step(c:Controls,dt:number=T.step){
    const p=this.player,b=this.boss
    const woods=this.chapter?.woods
    if(this.chapter?.rest){this.chapter.rest.advance(this,dt,c.jump);return}
    if(woods?.film){woods.advance(this,dt,c.jump);return}
    if(woods?.shop)return
    if(this.chapter?.film){this.chapter.film.advance(this,dt,c.jump);return}
    this.time+=dt
    this.slow=Math.max(0,this.slow-dt); this.flash=Math.max(0,this.flash-dt)
    this.messageTime=Math.max(0,this.messageTime-dt)
    if(this.mode==='lost'){
      p.elapsed+=dt; p.hit=Math.max(0,p.hit-dt*6); this.endTime+=dt
      return
    }
    if(this.mode==='results') return
    if(c.interact && this.nearby){this.start();return}
    if(this.mode==='duel') this.fightTime+=dt
    if(c.lock && this.fighting) this.locked=!this.locked
    if(this.mode==='escape'&&this.chapter){
      if(this.chapter.echo)c=this.chapter.echo.before(this,c,dt)
      if(c.lock)this.chapter.lock(this)
      if(this.chapter.lastFire&&(distance(p,this.chapter.lastFire)>2.65||p.hp<p.maxHP||p.potions<p.capacity))this.chapter.lastFire=undefined
      if(c.interact&&p.action==='idle')this.chapter.interact(this)
      if(this.chapter.rest||this.chapter.film||woods?.shop)return
      if(this.wrathImpact&&this.time-this.wrathImpact.time>=1.65)this.wrathImpact=undefined
    }
    const px=p.x,pz=p.z,bx=b.x,bz=b.z
    if(!woods?.dash.step(this,c,dt))p.update(this,c,dt)
    if(this.exploring)this.chapter!.update(this,dt)
    if(this.fighting) b.update(this,dt)
    if(this.wave && this.mode==='duel'){
      const wave=this.wave
      wave.r+=T.slam.speed*dt
      if(Math.abs(distance(p,wave)-wave.r)<p.radius+.16 && p.y<.38) this.incoming(wave,'slam')
      if(wave.r>=T.slam.radius) this.wave=undefined
    }
    if(this.mode==='won'){
      this.endTime+=dt; b.clock+=dt; b.hit=Math.max(0,b.hit-dt*6)
      if(!this.chapter&&this.endTime>2 && Math.abs(p.x)<2.25 && p.z<-9.65) this.mode='results'
    }
    p.vx=(p.x-px)/dt; p.vz=(p.z-pz)/dt
    b.vx=(b.x-bx)/dt; b.vz=(b.z-bz)/dt
  }
}

export class FixedClock {
  bank=0
  run(realDelta:number,step:(dt:number)=>void,rate:()=>number=()=>1){
    this.bank+=Math.min(T.catchUp,Math.max(0,realDelta))
    let elapsed=0
    while(this.bank+1e-9>=T.step/rate()){
      this.bank-=T.step/rate()
      step(T.step)
      elapsed+=T.step
    }
    return elapsed
  }
}
