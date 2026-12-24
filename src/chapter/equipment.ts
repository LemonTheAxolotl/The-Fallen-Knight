import type { World } from '../world.ts'
import { T } from '../tuning.ts'
import { sites } from './layout.ts'

export const unarmed={
  light:{cost:7,damage:12,duration:.39,reach:.94,advance:.27,arc:.5},
  heavy:{cost:17,damage:26,duration:.64,reach:1.05,advance:.43,arc:.62},
  kick:{cost:16,damage:18,duration:.66,reach:1.13,advance:.27,arc:.46}
}
export function bareStrike(kind:keyof typeof unarmed,club:boolean){
  const strike=unarmed[kind]
  return !club||kind==='kick'?strike:{...strike,damage:strike.damage+8,reach:strike.reach+.48,arc:.91}
}

export function equip(w:World){
  const c=w.chapter!,p=w.player
  c.equipped=true;c.club=false;c.crouching=false;c.key=true
  p.set('idle')
  Object.assign(p,sites.armoury,{yaw:Math.PI,vx:0,vz:0,potions:T.knight.maxPotions,stamina:T.knight.stamina,buff:0})
  w.locked=false;c.target=undefined
}
