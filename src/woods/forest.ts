import type {World} from '../world.ts'
import {distance} from '../motion.ts'
import {clear} from '../chapter/geometry.ts'
import {startRest} from '../chapter/rest.ts'
import {type Journey,saveJourney} from './saves.ts'
import {populate} from './encounters.ts'
import {applyUpgrades} from './upgrades.ts'
import {objects,sites,block,gates,terrain,pillars} from './layout.ts'
import {Dash} from './abilities.ts'
import {Guardian} from './boss.ts'
import {Sequence} from './cinema.ts'
import {Beast} from './enemies.ts'
import {updateForest} from './ai.ts'

export class Forest {
  data:Journey;practice:boolean
  guardian=new Guardian();dash=new Dash()
  king?:Beast;film?:Sequence;shop=false;spent=false
  barriers:ReturnType<typeof block>[]=[]
  constructor(w:World,data:Journey,practice=false){
    const c=w.chapter!,p=w.player
    this.data=structuredClone(data);this.practice=practice
    c.woods=this;c.equipped=true;c.key=true;c.practice=true;c.gold=data.gold
    w.time=data.seconds;w.deaths=data.deaths;w.stats.perfect=data.perfect;w.kills=data.kills;w.wrath=data.charge
    c.party=practice?[]:populate(data)
    applyUpgrades(w,data.up,data.claimed.includes('relic'))
    Object.assign(p,sites[practice?'boss':data.rest],{hp:p.maxHP,stamina:p.maxStamina,potions:p.capacity})
    if(practice||data.rest==='boss')this.begin(w)
    else if(!data.opened)this.film=new Sequence('road')
    this.walls(w);c.refresh(w)
  }
  alive(w:World,group:string){return w.chapter!.party.some(e=>e.hp&&(e as Beast).camp===group)}
  walls(w:World){
    const d=-w.player.z
    const locked=[this.alive(w,'road'),this.alive(w,'fort')&&this.alive(w,'den'),this.alive(w,'village')||!this.data.claimed.includes('survivor'),!this.data.trained,this.alive(w,'rot')]
    this.barriers=gates.filter((_,i)=>locked[i]).map(g=>block(0,g.d,55,1,'door'))
    if(this.king)this.barriers.push(block(0,542,36,1,'door'))
    w.chapter!.walls=[...terrain.filter(o=>Math.abs(o.z+d)<o.d/2+38),...this.barriers]
    if(d>505&&!this.guardian.broken)w.chapter!.walls.push(...pillars)
  }
  save(w:World){
    if(this.practice)return
    Object.assign(this.data,{gold:w.chapter!.gold,seconds:w.time,kills:w.kills,deaths:w.deaths,perfect:w.stats.perfect})
    if(!this.king)this.data.charge=w.wrath
    saveJourney(this.data)
  }
  near(w:World){
    if(this.king||this.dash.time)return
    const c=w.chapter!
    return objects.filter(o=>o!==c.lastFire&&distance(o,w.player)<2.65&&clear(w.player,o,o.kind==='fire'?c.walls.filter(b=>b.kind!=='fire'):c.walls)&&
      (!this.data.claimed.includes(o.kind)||['merchant','fire','survivor','letter'].includes(o.kind))&&!(o.kind==='shrine'&&this.data.dash))
      .sort((a,b)=>distance(a,w.player)-distance(b,w.player))[0]
  }
  interact(w:World){
    const q=this.near(w),p=w.player,j=this.data,c=w.chapter!
    if(!q)return
    const k=q.kind
    if((k==='relic'&&this.alive(w,'cave'))||(k==='cache'&&this.alive(w,'den'))){w.notice('Defeat the guardians first');return}
    if(k==='merchant'||k==='fire'){
      if(c.remaining.some(e=>distance(e,p)<9&&clear(e,p,c.walls))){w.notice('Enemies nearby');return}
      if(k==='merchant'){this.shop=true;return}
      if('checkpoint' in q)startRest(w,q,q.checkpoint)
      return
    }else{
      if(!j.claimed.includes(k))j.claimed.push(k)
      if(k==='letter')w.notice('“My patrol vanished. Seek the water’s veil.”  — Sir Edric',6)
      if(k==='survivor')w.notice('“The king imprisoned our guardian’s soul in the sacred tree.”',6)
      if(k==='shrine'){j.dash=true;w.notice('Spectral Dash awakened',2);w.emit('bell',p)}
      if(k==='relic'){applyUpgrades(w,j.up,true);p.hp+=20;w.notice('Heartwood · +20 maximum health',3)}
      if(k==='cache'||k==='chest'||k==='relic'){
        const gold=k==='cache'?130:k==='relic'?100:65
        c.gold+=gold;j.earned+=gold
        if(k!=='relic')w.notice('Treasure · '+gold+' gold',2)
      }
    }
    w.emit('click',p);this.save(w)
  }
  defeat(w:World,e:Beast){
    if(e.camp==='pack')return
    if(e===this.king){
      this.film=new Sequence('seal')
      w.player.set('idle');w.player.vx=w.player.vz=0;w.wrathImpact=undefined
      w.locked=false;w.chapter!.target=undefined;w.chapter!.party=[e];w.chapter!.arrows=[]
      w.emit('victory',e);return
    }
    const j=this.data
    if(j.dead.includes(e.id))return
    j.dead.push(e.id);j.earned+=e.spec.gold;w.chapter!.gold+=e.spec.gold
    w.notice(e.spec.name+' · +'+e.spec.gold+' gold',1.4);this.save(w)
  }
  begin(w:World){
    const c=w.chapter!
    w.player.set('idle');w.player.y=0;w.player.yaw=Math.PI;this.dash.time=0
    this.data.rest='boss';this.save(w)
    this.king=new Beast('king',0,565,'king','king')
    c.party=[this.king];c.arrows=[];c.target=this.king;w.locked=true;c.refresh(w)
    this.film=new Sequence('rise');w.emit('intro',this.king)
  }
  update(w:World,dt:number){
    const c=w.chapter!
    if(this.film||this.shop)return
    this.walls(w);c.refresh(w)
    if(!this.king&&w.player.z<=-549){this.begin(w);return}
    updateForest(w,dt);c.refresh(w)
  }
  advance(w:World,dt:number,skip:boolean){
    const s=this.film!
    s.time+=dt
    if(!skip&&s.time<s.duration)return
    if(s.kind==='road'){this.data.opened=true;this.save(w)}
    if(s.kind==='seal'){
      if(!this.practice){w.chapter!.gold+=this.king!.spec.gold;this.data.earned+=this.king!.spec.gold}
      this.data.seal=true
      this.data.complete=this.data.practiceUnlocked=true;w.mode='results';this.save(w)
    }
    this.film=undefined
  }
}
