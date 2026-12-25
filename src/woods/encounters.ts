import {Beast,type Species} from './enemies.ts'
import type {Journey} from './saves.ts'
type Row=[string,Species,number,number]
export const spawns:Row[]=[
  ['road','wolf',-2,82],['road','wolf',1.85,99],
  ['fort','bandit',-14,175],['fort','bow',-18,187],['fort','bandit',-17,205],
  ['fort','bandit',-12,218],['fort','bow',-16,244],['fort','bandit',-14,251],
  ['den','wolf',13,171],['den','wolf',17,182],['den','wolf',19,211],['den','wolf',12,220],
  ['den','alpha',16,244],['den','wolf',13,248],
  ['village','knight',-2,317],['village','shade',3,345],['village','knight',-4,358],['village','shade',2,368],
  ['cave','knight',25,349],['cave','shade',31,353],['cave','knight',33,347],
  ['rot','shade',4,427],['rot','knight',-1,434],['rot','knight',4,453],['rot','shade',-3,461],
  ['rot','wood',0,489],['rot','shade',7,491]
]
export function populate(j:Journey){
  return spawns.map(([group,type,x,d])=>new Beast(type,x,d,group,group+'-'+d)).filter(e=>!j.dead.includes(e.id))
}
