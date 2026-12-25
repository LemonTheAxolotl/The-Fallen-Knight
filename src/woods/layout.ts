import type {Block} from '../chapter/layout.ts'
import {clamp,smooth} from '../motion.ts'
export const spot=(x:number,d:number)=>({x,z:-d})
export const sites={
  start:spot(0,62),camp:spot(0,122),village:spot(0,327),last:spot(0,513),boss:spot(0,551),
  shrine:spot(0,402),king:spot(0,565),falls:spot(16,350)
}
export function elevation(d:number){
  if(d>=542)return 0
  const hill=(x:number)=>2.3*Math.sin(x*.042)+.76*Math.cos(x*.099)
  for(const center of [64,101,124,203,271,331,350,402,487,515]){
    const dist=Math.abs(center-d)
    if(dist<13)return hill(center)+(hill(d)-hill(center))*smooth((dist-7)/6)
  }
  return hill(d)*(1-smooth((d-522)/20))
}
export function trail(d:number){
  return Math.sin(d*.072)*4*Math.min(1,Math.abs(d-62)/30,Math.abs(d-124)/20,Math.abs(d-330)/22,Math.abs(d-402)/22,Math.abs(d-515)/20)*clamp((540-d)/22)
}
export function span(d:number){
  if(d>540)return Math.max(5,Math.sqrt(Math.max(0,23**2-(d-561)**2)))
  if(d>143&&d<305)return 25
  if(d>309&&d<369)return 16
  if(Math.abs(d-402)<18||Math.abs(d-487)<19)return 15
  return 10+Math.sin(.16*d)*1.75
}
export function lane(d:number){return d>139&&d<310?15*smooth((d-139)/24)*smooth((310-d)/24):0}
export const block=(x:number,d:number,w:number,depth:number,kind:Block['kind']='wall'):Block=>({x,z:-d,w,d:depth,area:'forest',kind})
export const bridges=[101,271]
export const huts=[[10,315],[-11,320],[10,329],[-10,340],[-11,357],[10,364]]
export const tents=[[8,128],[-8,124],[-22,193],[-9,203],[-21,222],[-10,234]]
export const pillars=Array.from({length:16},(_,j)=>{
  const angle=Math.PI*(j+.5)/8
  return block(Math.sin(angle)*20,561-Math.cos(angle)*20,2.02,2.02,'pillar')
})
export const trees=[[-6,76],[6,86],[-6,114],[6,134],[-19,168],[10,182],[-10,212],[20,230],[-20,255],[10,245],[20,280],[-6,375],[6,385],[-6,419],[6,438],[-6,465],[9,488],[-8,495],[6,521]]
export const terrain:Block[]=[block(0,54,80,2),block(0,583,80,2),block(0,223,13,126),
  block(38,350,3,20),block(27,340,23,7),block(27,360,23,7),
  ...trees.map(([x,d])=>block(x,d,1.35,1.35,'pillar')),
  ...huts.map(([x,d])=>block(x,d,6,6,'crate')),
  ...tents.map(([x,d])=>block(x,d,3.8,3.8,'crate')),
  block(-5,337,2.1,2.1,'pillar'),
  block(4,70,3,4,'crate'),block(-5,323,2.7,2.7,'crate')]
for(let d=56;d<=582;d+=2){
  const width=span(d)
  for(const side of [-1,1]){
    if(side>0&&Math.abs(d-350)<=6)continue
    terrain.push(block(side*(width+17),d,34,2.02))
  }
}
for(const d of bridges)for(const x of d===101?[0]:[-15,15])
  for(const sign of [-1,1])terrain.push(block(x+sign*7,d,8,6,'partition'))
for(const x of [-15])for(const d of [175,248])for(const side of [-1,1])terrain.push(block(x+side*6,d,6,.8,'rack'))
for(let i=1;i<12;i++){
  if(i===6)continue
  const a=i*Math.PI/6
  terrain.push(block(10*Math.sin(a),402-10*Math.cos(a),2,2,'pillar'))
}
export const gates=[{d:113,id:'road'},{d:307,id:'route'},{d:379,id:'village'},{d:415,id:'dash'},{d:504,id:'treant'}]
const items=[
  ['merchant',4,124],['letter',-4,121],['chest',-5,128],
  ['cache',19,257],['merchant',-4,332],['survivor',4,335],
  ['relic',34,350],['shrine',-1.6,402]
].map(([kind,x,d])=>({kind:String(kind),...spot(Number(x),Number(d))}))
const campfires=[
  {kind:'fire',checkpoint:'camp',...spot(-1.5,124)},
  {kind:'fire',checkpoint:'village',...spot(1.5,329)},
  {kind:'fire',checkpoint:'last',...spot(1.5,515)}
] as const
export const objects=[...items,...campfires]
for(const fire of campfires)terrain.push(block(fire.x,-fire.z,1.1,1.1,'fire'))
