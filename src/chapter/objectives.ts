import { distance, type Point } from '../motion.ts'
import type { World } from '../world.ts'
import { lessons } from './echoConfig.ts'
import {forestObjective} from '../woods/objectives.ts'
import { at, room, sites, type Area } from './layout.ts'

const tasks=['Escape your cell.','Avoid the prison guards.','Find the armoury key.','Reach the armoury.',
  'Recover your equipment.','Fight through the prison yard.','Defeat the Heavy Guard.','Reach the campfire.',
  'Defeat the Gatekeeper.','Escape Ironhold Prison.']
const prompts={key:'Take armoury key',club:'Take wooden club',stand:'to recover your equipment.',fire:'Rest and save'}
export function progress(w:World){
  const c=w.chapter!,z=w.player.z
  if(w.mode==='won'||w.mode==='results')return 9
  if(c.rested)return 8
  if(c.equipped){
    if(c.remaining.some(e=>e.home.id==='yard'||e.home.id==='gallery'))return 5
    return c.remaining.some(e=>e.home.id==='tower')?6:7
  }
  if(c.key)return z<=room('armoury').south?4:3
  return z>room('cell').north?0:z>room('corridor').north?1:2
}
export function objective(w:World){
  if(w.chapter?.woods)return forestObjective(w)
  const c=w.chapter!,p=w.player,r=at(p.z),step=progress(w)
  const gate=(id:Area)=>({x:room(id).gate,z:room(id).north})
  const foe=c.remaining.filter(e=>e.home===r).sort((a,b)=>distance(a,p)-distance(b,p))[0]
  const goals:Point[]=[gate('cell'),gate('corridor'),sites.key,gate('storage'),sites.stand,
    r.id==='gallery'||r.id==='yard'?foe??gate(r.id):gate(r.id),
    r.id==='tower'?foe??gate(r.id):gate(r.id),r.id==='camp'?sites.fire:gate(r.id),
    w.fighting?w.boss:gate('camp'),{x:0,z:sites.finish}]
  const id=c.nearby(w)
  if(c.echo&&!c.echo.waiting&&c.echo.id!=='gear'&&c.echo.id!=='salute')
    return {name:'Echoes of the Past',text:lessons[c.echo.id][0],prompt:'',goal:c.echo.goal(w)}
  const goal=step<9&&r.north>goals[step].z?gate(r.id):goals[step]
  return {name:r.name,text:tasks[step],prompt:id?prompts[id]:'',goal}
}
