import { clamp, type Point } from '../motion.ts'
import { elevation } from '../woods/layout.ts'

// South to north along decreasing Z. Gate coordinates belong to the outgoing room.
export type Area='cell'|'corridor'|'storage'|'armoury'|'gallery'|'yard'|'ascent'|'tower'|'descent'|'camp'|'court'|'forest'
export interface Room {
  id:Area; name:string; south:number; north:number; half:number; rise:number
  gate:number; width:number; requirement?:'clear'|'equipped'|'key'|'rest'|'victory'
  height:number; objective:string
}
export const rooms:Room[]=[
  {id:'cell',name:'Prison Cell',south:124,north:112,half:4,rise:0,gate:1,width:3,height:5,objective:'Escape your cell.'},
  {id:'corridor',name:'Prison Corridor',south:112,north:99,half:5,rise:0,gate:2.7,width:3.6,height:6,objective:'Avoid the prison guards.'},
  {id:'storage',name:'Storage Room',south:99,north:90,half:6,rise:0,gate:1.4,width:3.4,height:6,requirement:'key',objective:'Find the armoury key.'},
  {id:'armoury',name:'Armoury',south:90,north:80,half:8,rise:0,gate:-2,width:4,height:7,requirement:'equipped',objective:'Recover your equipment.'},
  {id:'gallery',name:'Armoury Watch',south:80,north:69,half:8,rise:0,gate:-2,width:4,height:7,requirement:'clear',objective:'Fight through the prison yard.'},
  {id:'yard',name:'Prison Yard',south:69,north:53,half:10,rise:0,gate:0,width:6,height:5,requirement:'clear',objective:'Climb to the guard tower'},
  {id:'ascent',name:'Tower Steps',south:53,north:47,half:3,rise:2.4,gate:0,width:6,height:5,objective:'Climb to the guard tower'},
  {id:'tower',name:'Guard Tower',south:47,north:33,half:6,rise:0,gate:0,width:6,height:8,requirement:'clear',objective:'Descend to the campfire'},
  {id:'descent',name:'The Watch Road',south:33,north:27,half:3,rise:-2.4,gate:0,width:6,height:3,objective:'Descend to the campfire'},
  {id:'camp',name:'Campfire',south:27,north:13,half:6,rise:0,gate:0,width:5,height:4,requirement:'rest',objective:'Enter the Gatekeeper’s court'},
  {id:'court',name:'Gatekeeper’s Court',south:13,north:-12,half:12,rise:0,gate:0,width:4,height:6,requirement:'victory',objective:'Defeat the Gatekeeper'},
  {id:'forest',name:'Forest Entrance',south:-12,north:-21,half:2,rise:0,gate:0,width:0,height:0,objective:'Follow the moonlit path'}
]
export const room=(id:Area)=>rooms.find(r=>r.id===id)!
export const at=(z:number)=>rooms.find(r=>z>r.north)??rooms[rooms.length-1]
export const sites={
  start:{x:1,z:119.5},key:{x:4.25,z:94},club:{x:-1.55,z:96.6},
  stand:{x:1.4,z:83},armoury:{x:1.4,z:85},fire:{x:-1.6,z:20},rest:{x:0,z:19.5},
  engage:8.5, finish:-18.5, interact:2.15, gateTime:.72, steps:16
}
export function ground(z:number){
  if(z<-30)return elevation(-z)
  let y=0
  for(const r of rooms)if(r.rise)y+=r.rise*clamp((r.south-z)/(r.south-r.north))
  return y
}
export interface Block extends Point {w:number;d:number;kind:'wall'|'partition'|'door'|'crate'|'rack'|'fire'|'pillar'|'bench'|'stand'|'shelf'|'barrel'; area:Area}
export const blocks:Block[]=[]
function add(area:Area,kind:Block['kind'],x:number,z:number,w:number,d:number){
  if(w>0)blocks.push({area,kind,x,z,w,d})
}
add('cell','wall',0,rooms[0].south+.35,10,.7)
for(const [i,r] of rooms.entries()){
  for(const s of [-1,1]){
    add(r.id,'wall',s*(r.half+.35),(r.south+r.north)/2,.7,r.south-r.north)
    const edge=Math.max(r.half,rooms[i+1]?.half??0)
    const jamb=r.gate+s*r.width/2
    add(r.id,'partition',(s*edge+jamb)/2,r.north,edge-s*jamb,.65)
  }
  if(r.requirement)add(r.id,'door',r.gate,r.north,r.width,.32)
}
add('corridor','crate',-.61,107.5,2,2)
add('corridor','crate',-.61,102.6,2.1,2.4)
add('storage','bench',4.25,93.65,2.4,1)
add('storage','bench',-1.55,96.35,2.5,1)
add('storage','shelf',-5.42,94.5,1,6)
add('storage','crate',-2.15,92,2,2)
add('storage','barrel',5.21,97,1.25,2)
add('armoury','stand',sites.stand.x,sites.stand.z,2.24,1.05)
add('armoury','rack',-6.9,85,1.7,6)
add('armoury','bench',5.75,85,2.8,1.1)
add('gallery','crate',-3.6,77,2.1,2)
add('gallery','crate',5.6,74,2,2)
add('yard','crate',6.2,60,2.4,2)
add('yard','crate',-6,64,2,2)
for(const x of [-4.7,4.7])for(const z of [36,44])add('tower','pillar',x,z,1.25,1.25)
add('camp','fire',sites.fire.x,sites.fire.z,1.2,1.2)
add('camp','crate',4.6,22,1.9,2)
