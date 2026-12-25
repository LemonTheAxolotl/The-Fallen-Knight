import {loadCheckpoint,type Save} from '../chapter/checkpoints.ts'
import {base} from './upgrades.ts'
export const fresh=(gold=0,charge=0)=>({version:1,gold,charge,up:base(),claimed:[] as string[],dead:[] as string[],
  rest:'start' as 'start'|'camp'|'village'|'last'|'boss',seconds:0,kills:0,deaths:0,perfect:0,earned:0,
  dash:false,trained:false,seal:false,complete:false,practiceUnlocked:false,opened:false})
export type Journey=ReturnType<typeof fresh>
const key='fallen-woods-v1'
export function saveJourney(data:Journey){
  try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
}
export function journey(old:Save|undefined=loadCheckpoint()):Journey|undefined{
  try{
    const j=JSON.parse(localStorage.getItem(key)??'null')
    if(j?.version===1&&Array.isArray(j.dead)&&Array.isArray(j.claimed)&&j.up&&Number.isFinite(j.gold)&&['start','camp','village','last','boss'].includes(j.rest))return j
  }catch{}
  if(old?.complete){
    const j=fresh(old.gold,old.charge);saveJourney(j);return j
  }
}
export function replay(j:Journey){
  const next=fresh(j.gold)
  next.up={...j.up};next.practiceUnlocked=true;next.dash=j.dash;next.seal=j.seal
  next.claimed=j.claimed.filter(k=>k==='relic')
  return next
}
