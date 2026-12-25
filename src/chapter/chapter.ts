import { distance, type Body, type Point } from '../motion.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import { updateParty } from './ai.ts'
import { blocks, rooms, sites, type Area } from './layout.ts'
import { clear, travel } from './geometry.ts'
import { spawnParty } from './spawns.ts'
import { tactics } from './enemies.ts'
import type { Soldier } from './soldier.ts'
import type { Arrow } from './combat.ts'
import { collect } from './loot.ts'
import { saveCheckpoint, type Save, type Stage } from './checkpoints.ts'

import { Film } from './cinematics.ts'
import { progress } from './objectives.ts'
import type { Tutorial } from './tutorial.ts'
import { barrels } from './echoConfig.ts'

export class Chapter {
  woods?:import('../woods/forest.ts').Forest
  echo?:Tutorial
  equipped=false;club=false;completed=0
  crouching=false;running=false
  film?:Film
  gold=0;key=false;rested=false
  party:Soldier[]=[]
  drops:Point[]=[]
  arrows:Arrow[]=[]
  gates:Partial<Record<Area,number>>={}
  walls=blocks
  bodies:Body[]=[]
  target?:Soldier
  checkpoint?:Save
  practice=false
  bossStarted=false
  lastEnemy=''
  constructor(w:World,save?:Save,cinematic=true){
    this.party=spawnParty(save?.cleared)
    this.checkpoint=save
    if(save){
      this.gold=save.gold;w.wrath=save.charge;this.key=save.key;this.rested=save.stage==='rest'
      this.equipped=save.equipped;this.club=save.club;this.completed=save.completed
    }else if(cinematic)this.film=new Film('escape')
    Object.assign(w.player,sites[save?.stage==='armoury'?'armoury':this.rested?'rest':'start'])
    if(!this.equipped)w.player.potions=0
    this.refresh(w)
    this.doors(w,1)
  }
  save(w:World,stage:Stage){
    const cleared=rooms.filter(r=>r.north>=sites[stage==='cell'?'start':stage].z||
      (r.requirement==='clear'&&!this.remaining.some(e=>e.home===r))).map(r=>r.id)
    this.checkpoint={version:3,stage,cleared,charge:w.wrath,gold:this.gold,key:this.key,club:this.club,
      equipped:this.equipped,completed:this.completed,complete:false,playtime:w.time,kills:w.kills,deaths:w.deaths,perfect:w.stats.perfect}
    return !this.practice&&saveCheckpoint(this.checkpoint)
  }
  syncStats(w:World){
    if(this.woods){this.woods.save(w);return}
    if(!this.checkpoint||this.practice)return
    this.checkpoint={...this.checkpoint,playtime:w.time,kills:w.kills,deaths:w.deaths,perfect:w.stats.perfect}
    saveCheckpoint(this.checkpoint)
  }
  get remaining(){return this.party.filter(e=>e.hp)}
  refresh(w:World){
    this.bodies=[w.player,...this.remaining,...(this.echo?.targets??[])]
    if(this.target&&(!this.target.hp||distance(this.target,w.player)>tactics.lockRange||!clear(w.player,this.target,this.walls))){
      this.target=undefined;w.locked=false
    }
  }
  lock(w:World){
    const p=w.player
    this.target=w.locked?undefined:(this.echo?.training?this.echo.targets:this.remaining).filter(e=>distance(e,p)<=tactics.lockRange&&clear(e,p,this.walls))
      .sort((a,b)=>distance(a,p)-distance(b,p))[0]
    w.locked=!!this.target
  }
  move(w:World,yaw:number,d:number){
    const extra=this.echo?.obstacles(w)
    travel(w.player,yaw,d,extra?.length?this.walls.concat(extra):this.walls,this.bodies)
  }
  doors(w:World,dt:number){
    for(const r of rooms){
      if(!r.requirement)continue
      const unlocked=r.requirement==='victory'?w.mode==='won'&&w.endTime>1.9:
        r.requirement==='rest'?this.rested:
        r.requirement==='key'?this.key:r.requirement==='equipped'?this.equipped&&!this.echo:
        !this.party.some(e=>e.hp&&e.home.id===r.id)
      const was=this.gates[r.id]??0
      if(unlocked&&was<1&&dt>0){
        if(!was&&dt<1&&r.requirement!=='victory')w.emit('gate',w.player)
        this.gates[r.id]=Math.min(1,was+dt/sites.gateTime)
      }
    }
    this.walls=blocks.filter(o=>o.kind!=='door'||(this.gates[o.area]??0)<.8||(o.area==='camp'&&this.bossStarted))
    if(this.echo?.cover)this.walls.push(...barrels)
  }
  nearby(w:World){
    const p=w.player
    for(const id of ['key','club','stand','fire'] as const){
      if(id==='key'?this.key:id==='club'?this.club||this.equipped:id==='stand'?!this.key||this.equipped:!this.equipped||this.rested)continue
      const where=sites[id]
      if(distance(p,where)<=sites.interact&&clear(p,where,this.walls.filter(o=>o.kind!=='bench'&&o.kind!=='stand'&&o.kind!=='fire')))return id
    }
  }
  interact(w:World){
    if(this.woods){this.woods.interact(w);return}
    const p=w.player,id=this.nearby(w)
    if(id==='key'||id==='club'){
      this[id]=true
      this.completed=progress(w)
      this.save(w,'cell')
      w.emit('click',p);w.notice(id==='key'?'Armoury key acquired':'Wooden club acquired',1.65)
    }else if(id==='stand'){
      this.film=new Film('armour')
      w.events=[];w.locked=false;this.target=undefined
      p.vx=p.vz=0
    }else if(id==='fire'){
      this.rested=true
      p.hp=T.knight.hp;p.stamina=T.knight.stamina;p.potions=T.knight.maxPotions
      this.completed=8
      const saved=this.save(w,'rest')
      w.emit('healed',p);w.notice(saved?'Checkpoint saved  ·  Restored':'Restored  ·  Session checkpoint',2)
    }
  }
  update(w:World,dt:number){
    if(this.woods){this.woods.update(w,dt);return}
    if(w.mode==='escape'){
      this.refresh(w)
      if(!this.echo?.training&&!this.echo?.detected)updateParty(w,dt)
      this.echo?.after(w,dt)
      this.refresh(w)
      if(w.mode!=='escape')return
      if(this.equipped)collect(w,this.drops)
      const done=progress(w)
      if(done>this.completed){
        this.completed=done
        if(this.checkpoint&&this.equipped&&!this.rested){
          // Keep cleared encounters in sync with finished yard/tower objectives.
          this.save(w,'armoury')
        }else if(this.checkpoint){
          this.checkpoint.completed=done
          this.syncStats(w)
        }
      }
      if(this.rested&&w.player.z<=sites.engage&&w.player.action!=='wrath'){
        this.bossStarted=true
        w.wrathImpact=undefined
        this.arrows=[];this.target=undefined
        w.mode='intro';w.locked=true
        w.emit('bell',w.boss);w.emit('intro',w.boss)
      }
    }
    this.doors(w,dt)
    if(w.mode==='won'&&w.player.z<sites.finish){
      w.mode='results'
      if(this.checkpoint&&!this.practice){
        this.checkpoint={...this.checkpoint,gold:this.gold,charge:w.wrath,completed:10,complete:true,playtime:w.time,kills:w.kills,deaths:w.deaths,perfect:w.stats.perfect}
        saveCheckpoint(this.checkpoint)
      }
    }
  }
}
