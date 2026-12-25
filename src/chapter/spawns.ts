import type { Kind } from './enemies.ts'
import { at } from './layout.ts'
import { Soldier } from './soldier.ts'

export type Spawn=[kind:Kind,x:number,z:number,patrolX:number,patrolZ:number]
export const spawns:Spawn[]=[
  ['guard',-3.9,106.6,-.81,105.06],['guard',-1.36,100.2,-3.8,102.8],
  ['guard',-1.5,77,1,78],['guard',3.8,77,.4,76],['archer',-1,72,3,72],
  ['guard',-3,63,0,61],['guard',4,57,2,60],['archer',-5,56,-1,55],
  ['heavy',0,40,2,39]
]
export function spawnParty(cleared:string[]=[]){
  return spawns.filter(s=>!cleared.includes(at(s[2]).id)).map(s=>new Soldier(...s))
}
