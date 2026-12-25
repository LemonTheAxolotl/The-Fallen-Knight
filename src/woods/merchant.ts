import type {World} from '../world.ts'
import {applyUpgrades} from './upgrades.ts'
export const goods=[
  ['potion','Healing potion',20,0,1],['blade','Sword damage',100,4,5],['life','Maximum health',120,4,15],
  ['breath','Maximum stamina',100,3,15],['flasks','Potion capacity',200,2,1]
] as const
export const descriptions=['Recover 40 HP when consumed','Strengthen every sword strike','Raise your health limit','Extend your stamina bar','Carry another healing potion']
export function offer(w:World,i:number){
  const [key,label,price,limit,gain]=goods[i],p=w.player,c=w.chapter!,j=c.woods!.data
  const current=[p.potions,20+p.bonus,p.maxHP,p.maxStamina,p.capacity][i]
  const full=key==='potion'?current>=p.capacity:j.up[key]>=limit
  return {label,price,current,next:current+gain,full,can:!full&&c.gold>=price}
}
export function buy(w:World,i:number){
  const c=w.chapter!,f=c.woods!,j=f.data,p=w.player
  if(!f.shop||!goods[i]||!offer(w,i).can)return false
  const [key,,cost]=goods[i]
  c.gold-=cost
  if(key==='potion')p.potions++
  else{
    j.up[key]++
    applyUpgrades(w,j.up,j.claimed.includes('relic'))
    if(key==='life')p.hp+=15
    if(key==='breath')p.stamina+=15
  }
  f.save(w);return true
}
