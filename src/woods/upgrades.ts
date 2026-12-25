import type {World} from '../world.ts'
export const base=()=>({blade:0,life:0,breath:0,flasks:0})
export type Upgrades=ReturnType<typeof base>
export function applyUpgrades(w:World,u:Upgrades,relic:boolean){
  const p=w.player
  p.maxHP=100+15*u.life+(relic?20:0)
  p.maxStamina=100+15*u.breath
  p.capacity=3+u.flasks;p.bonus=u.blade*5
}
