import { Body, angle, clamp, distance, move, offset, smooth, sweep, turn, wrap } from './motion.ts'
import { T, type Attack } from './tuning.ts'
import type { World } from './world.ts'

const B=T.boss
type State='intro'|'approach'|'circle'|'wind'|'active'|'recover'|'stagger'|'shed'|'dead'
const patterns:Attack[][]=[[],['chop','sweep'],['dash','chop','sweep','sweep'],['slam','sweep','dash','chop','sweep']]
export class Executioner extends Body {
  hp:number=B.hp; phase=1; hit=0; index=0; clock=0; duration:number=B.intro
  state:State='intro'; attack:Attack='chop'; spent=false; combo=false
  plateTime=-1
  constructor(){super(0,-5,0,T.enemyRadius)}
  get progress(){return clamp(this.clock/this.duration)}
  get pose(){
    if(this.state==='wind') return {action:this.attack,t:this.progress*.5}
    if(this.state==='active') return {action:this.attack,t:.5+this.progress*.2}
    if(this.state==='recover') return {action:this.attack,t:.7+this.progress*.3}
    return {action:['circle','approach'].includes(this.state)?'idle':this.state,t:this.progress}
  }
  set(state:State,duration=1){
    this.state=state; this.clock=0; this.duration=duration
  }
  begin(w:World,attack:Attack,combo=false) {
    this.attack=attack; this.spent=false
    this.combo=!combo && this.phase===3 && attack==='sweep' && this.index%5===2
    this.set('wind',T[attack].wind)
    w.emit(attack,this)
  }
  update(w:World,dt:number) {
    const p=w.player, d=distance(this,p), desired=angle(this,p)
    const prev=this.progress
    this.clock+=dt
    this.hit=Math.max(0,this.hit-dt*5)
    const done=this.clock+1e-8>=this.duration
    const t=this.progress
    const aim=(speed:number)=>{this.yaw=turn(this.yaw,desired,speed*dt)}
    const step=(yaw:number,speed:number)=>move(this,yaw,speed*dt,[p])
    const a=this.attack, spec=T[a]
    if(this.plateTime>=0) this.plateTime+=dt
    if(this.state==='intro') {
      if(done) {this.set('approach'); w.mode='duel'}
      return
    }
    if(this.state==='shed') {
      if(t>=.56 && this.plateTime<0) {this.plateTime=0; w.emit('plate',this)}
      if(done) this.set('approach')
      return
    }
    if(this.state==='stagger'||this.state==='recover') {
      if(done){
        if(this.state==='recover'&&this.combo) this.begin(w,'sweep',true)
        else this.set('circle',B.circle)
      }
      return
    }
    if(this.state==='circle'||this.state==='approach'){
      if(this.phase===1 && this.hp<=B.hp*B.phase2){
        this.phase=2; this.index=0; this.set('shed',B.shed); w.emit('shed',this); return
      }
      if(this.phase===2 && this.hp<=B.hp*B.phase3){
        this.phase=3; this.index=1; this.begin(w,'slam'); return
      }
      aim(B.turn)
      if(this.state==='circle'){
        step(desired+(this.index%2===0?-1:1)*(d<2.15?2.4:1.15),1.42)
        if(done) this.set('approach')
        return
      }
      const sequence=patterns[this.phase], next=sequence[this.index%sequence.length]
      const reach=next==='dash'?8:next==='slam'?6:B.attackAt
      if(Math.abs(wrap(this.yaw-desired))<.38){
        if(d<=reach){ this.index++; this.begin(w,next) }
        else step(this.yaw,B.approach)
      }
      return
    }
    if(this.state==='wind') {
      if(this.clock<spec.wind-spec.commit) aim(B.turn*.82)
      if(done){
        this.set('active',spec.duration)
        if(a!=='dash') w.emit('axe',this)
      }
      return
    }
    if(this.state!=='active') return
    if(a==='chop'){
      move(this,this.yaw,T.chop.advance*(smooth(t/.5)-smooth(prev/.5)),[p])
      if(prev<.5 && t>=.5) w.emit('ground',offset(this,this.yaw,3))
      if(t>=.46 && prev<.7 && sweep(this,p,this.yaw,this.yaw,T.chop.reach,.5)) w.incoming(this,a)
    } else if(a==='sweep') {
      const arc=(u:number)=>this.yaw+(2*u-1)*T.sweep.arc
      if(sweep(this,p,arc(prev),arc(t),T.sweep.reach,.19)) w.incoming(this,a)
    } else if(a==='dash') {
      const wall=move(this,this.yaw,T.dash.speed*dt,[])
      if(distance(p,this)<T.enemyRadius+T.radius+.12) {
        w.incoming(this,a)
        const away=angle(this,p)
        move(p,away,Math.max(0,T.enemyRadius+T.radius+.01-distance(p,this)),[])
        if(distance(p,this)<T.enemyRadius+T.radius-.01) {
          move(this,away+Math.PI,T.enemyRadius+T.radius-distance(p,this),[])
          this.set('stagger',B.stagger); w.emit('ground',this); return
        }
        if(p.action!=='roll'){ this.set('recover',T.dash.recovery); return }
      }
      if(wall) {this.set('stagger',B.stagger); w.emit('ground',this); return}
    } else if(prev<.3 && t>=.3) {
      const origin=offset(this,this.yaw,1.3)
      w.wave={...origin,r:0,spent:false}
      w.crack=origin
      w.emit('wave',origin)
    }
    if(done && this.state==='active') this.set('recover',this.combo?B.comboGap:spec.recovery)
  }
}
