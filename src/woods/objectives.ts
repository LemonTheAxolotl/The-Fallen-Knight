import type {World} from '../world.ts'
import {sites,spot} from './layout.ts'
export const prompts:Record<string,string>={fire:'Rest and save',merchant:'Trade',survivor:'Speak',letter:'Read letter',chest:'Open chest',cache:'Search the den',relic:'Take the heartwood',shrine:'Awaken the Echo'}
export function forestObjective(w:World){
  const p=w.player,f=w.chapter!.woods!,d=-p.z,j=f.data,near=f.near(w)
  const task=(name:string,text:string,goal=sites.king)=>({name,text,goal,prompt:near?prompts[near.kind]:''})
  const foe=(groups:string[])=>w.chapter!.remaining.filter(e=>groups.includes((e as import('./enemies.ts').Beast).camp))
    .sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
  if(f.king)return task('Sacred sanctuary','Free the guardian',f.king)
  if(p.x>16&&Math.abs(d-350)<10)return j.claimed.includes('relic')?task('Secret cave','Return to the village',sites.falls):task('Secret cave',foe(['cave'])?'Defeat the guardians':'Claim the heartwood',foe(['cave'])??spot(34,350))
  if(d<114)return task('The Royal Road',foe(['road'])?'Hunt the two wolves':'Follow the road',foe(['road'])??sites.camp)
  if(d<149)return task('Abandoned campsite','West · Bandits   /   East · Wolves',spot(0,148))
  if(d<307){
    const west=p.x<0,enemy=foe([west?'fort':'den'])
    return task(west?'Bandit territory':'Wolf den',enemy?'Clear either route':'Reach the village',enemy??sites.village)
  }
  if(d<380)return task('Forgotten village',foe(['village'])?'Clear the village':!j.claimed.includes('survivor')?'Find the survivor':'Seek the shrine',foe(['village'])??(!j.claimed.includes('survivor')?spot(4,335):sites.shrine))
  if(d<415)return task('Ancient shrine',!j.dash?'Touch the altar':!j.trained?'Dash across the circle':'Follow the golden road',j.trained?sites.last:sites.shrine)
  if(d<505)return task('Corrupted forest',foe(['rot'])?'Destroy the blight':'Reach the last fire',foe(['rot'])??sites.last)
  return task('The last vigil','Enter the sanctuary')
}
