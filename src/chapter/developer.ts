import { rooms,room,sites,type Area } from './layout.ts'
import { Soldier } from './soldier.ts'
import { enemies,type Kind } from './enemies.ts'
import type { World } from '../world.ts'
import { clear } from './geometry.ts'
import { distance } from '../motion.ts'

// Explicitly opt in on the development server. No writes to the story save.
export function developer(current:()=>World,reset:()=>void){
  function go(id:Area){
    const r=room(id),w=current()
    if(!r)throw Error('Unknown area')
    w.campaign(undefined,false)
    const c=w.chapter!
    c.practice=true
    const visited=rooms.slice(0,rooms.indexOf(r))
    c.party=c.party.filter(e=>!visited.includes(e.home))
    c.key=visited.includes(room('storage'))
    c.equipped=visited.includes(room('armoury'))
    w.player.potions=c.equipped?3:0
    c.rested=visited.includes(room('camp'))
    w.player.z=r.id==='cell'?sites.start.z:r.south-1.85
    w.player.x=visited.at(-1)?.gate??0
    if(r.id==='forest'){
      w.player.z=r.north+3
      c.bossStarted=true;w.boss.hp=0;w.boss.set('dead');w.mode='won';w.endTime=3
    }
    c.refresh(w);c.doors(w,1);reset()
  }
  function spawn(kind:Kind){
    const w=current(),p=w.player,c=w.chapter
    if(!c||w.mode!=='escape'||!Object.hasOwn(enemies,kind))throw Error('Use go(area) first')
    c.practice=true
    for(const d of [4,2.5,1.65])for(let i=0;i<12;i++){
      const x=p.x+Math.sin(i*.524)*d,z=p.z-Math.cos(i*.524)*d
      if(!clear(p,{x,z},c.walls,enemies[kind].radius)||c.remaining.some(e=>distance(e,{x,z})<1.1))continue
      c.party.push(new Soldier(kind,x,z));c.refresh(w);return
    }
    throw Error('No clear spawn position')
  }
  Object.assign(window,{ironhold:{areas:rooms.map(r=>r.id),go,spawn,
    encounter:(id:Area,kinds:Kind[])=>{
      go(id)
      const w=current(),c=w.chapter!
      c.party=[];c.refresh(w)
      kinds.forEach(spawn)
    }}})
}
