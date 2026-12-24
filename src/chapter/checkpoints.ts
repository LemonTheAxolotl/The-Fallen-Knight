import { rooms, type Area } from './layout.ts'
export type Stage='cell'|'armoury'|'rest'
export type Save={version:3;stage:Stage;gold:number;charge:number;cleared:Area[];key:boolean;equipped:boolean;club:boolean;completed:number;complete:boolean;playtime?:number;kills?:number;deaths?:number;perfect?:number}
const slot='ironhold-escape-v3'
export function loadCheckpoint():Save|undefined{
  try{
    const s=JSON.parse(localStorage.getItem(slot)??localStorage.getItem('ironhold-escape-v2')??'null')
    if(!s||!Number.isSafeInteger(s.gold)||s.gold<0||!Number.isFinite(s.charge)||s.charge<0||s.charge>100)return
    if(s.version===2&&s.key===true&&Array.isArray(s.cleared))
      return {...s,version:3,stage:'rest',equipped:true,club:false,completed:s.complete?10:8,cleared:rooms.filter(r=>r.north>=27).map(r=>r.id)}
    if(s.version===3&&['cell','armoury','rest'].includes(s.stage)&&typeof s.key==='boolean'&&
      s.equipped===(s.stage!=='cell')&&(!s.equipped||s.key)&&typeof s.club==='boolean'&&
      Number.isInteger(s.completed)&&s.completed>=0&&s.completed<=10&&Array.isArray(s.cleared))return s
  }catch{/* Private browsing can disable storage. */}
}
export function saveCheckpoint(s:Save){
  try{localStorage.setItem(slot,JSON.stringify(s));return true}catch{return false}
}
export function clearCheckpoint(){
  try{localStorage.removeItem(slot);localStorage.removeItem('ironhold-escape-v2')}catch{/* Storage may be unavailable. */}
}
