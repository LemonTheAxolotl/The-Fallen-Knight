import { distance, type Point } from '../motion.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import type { Soldier } from './soldier.ts'

export function award(w:World,e:Soldier,roll=Math.random()){
  const c=w.chapter!
  c.gold+=e.spec.gold
  w.notice(e.spec.name+'  ·  +'+e.spec.gold+' gold')
  w.emit('click',e)
  if(roll<e.spec.drop)c.drops.push({x:e.x,z:e.z})
}
export function collect(w:World,drops:Point[]){
  const p=w.player
  for(let i=drops.length-1;i>=0;i--){
    if(distance(p,drops[i])<1.1&&p.potions<T.knight.maxPotions){
      p.potions++;drops.splice(i,1);w.notice('Potion recovered')
    }
  }
}
