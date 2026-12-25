import { clamp } from './motion.ts'
import type { MobileOptions } from './mobileSettings.ts'

// Original line emblems, drawn on a 32-unit shield.
export const symbols={
  dash:['Spectral Dash','M2 8H11L18 16 11 24H2L10 16ZM16 6 29 16 16 26 23 16Z'],
  attack:['Strike · hold for heavy','M6 26 23 5 29 3 28 10 8 28Z M8 15 18 25M3 26 6 29M14 20 25 8'],
  block:['Block','M16 3Q22 7 28 7V13Q28 23 16 29Q4 23 4 13V7Q10 7 16 3ZM16 8V24M9 13H23'],
  roll:['Dodge roll','M6 13A11 11 0 1 1 6 23M2 8 6 14 12 10M13 18A4 4 0 1 1 19 21L12 22M2 18H9'],
  jump:['Jump','M7 13 16 4 25 13M16 5V23M6 22V27H26V22'],
  parry:['Parry or kick','M5 5 10 6 26 27M27 5 22 6 6 27M4 18 13 26M19 26 28 18M16 2V8'],
  sprint:['Sprint','M20 3A3 3 0 1 0 20 9A3 3 0 1 0 20 3M6 16 12 11 18 12 21 17 28 14M17 13 13 20 21 22 20 29M13 20 10 25 3 25M4 10H8'],
  crouch:['Crouch','M22 8A3 3 0 1 0 22 14A3 3 0 1 0 22 8M3 4H29M20 17 14 14 8 21 18 21 14 27 6 27M19 17 21 21 27 19'],
  wrath:['Wrath of the Fallen','M18 2 7 18H15L12 30 25 13H17ZM10 6 4 11M23 26 29 21M3 21 7 25M25 6 29 10'],
  potion:['Heal','M12 4H20V8H12ZM13 8V12A9 9 0 1 0 19 12V8M12 20H20M16 16V24'],
  lock:['Lock on','M4 12V5H11M21 5H28V12M28 20V27H21M11 27H4V20M16 10 22 16 16 22 10 16Z'],
  interact:['Interact','M5 17Q7 14 11 19V8Q13 4 15 8V15 5Q17 2 19 5V15 8Q21 5 23 8V16 12Q25 9 27 12V21L23 28H13Z'],
  pause:['Pause','M9 6H13V26H9ZM19 6H23V26H19Z'],
  stick:['Move','M12 6 16 2 20 6M6 12 2 16 6 20M26 12 30 16 26 20M12 26 16 30 20 26'],
  skip:['Skip','M7 7 20 16 7 25ZM24 7V25']
}
export type Button=keyof typeof symbols
export const ids=Object.keys(symbols) as Button[]
export const finger='<svg viewBox="0 0 36 44"><path d="M10 22V6Q13 1 16 6V18Q18 14 21 18Q24 15 27 20Q33 18 33 26L29 40H13L3 26Q1 20 6 21L10 25Z"/></svg>'
export function emblem(id:Button){
  return '<svg viewBox="0 0 32 32"><path d="'+symbols[id][1]+'"/></svg>'
}

// Distances from the nearest edge in thumb-sized units. Mirror the whole
// layout, including saved offsets, without reversing the emblems.
export function placement(id:Button,u:number,w:number,h:number){
  const points:Record<Button,[number,number,number]>={
    dash:[-4.46,2.4,.96],
    stick:[1.64,1.65,2.34],sprint:[.78,3.51,.97],crouch:[2.05,3.54,.95],
    potion:[3.42,2.55,.94],wrath:[3.69,1.13,1.08],
    attack:[-1.58,1.81,1.35],block:[-3.13,1.96,1.07],jump:[-.64,.62,.99],
    roll:[-2.6,.65,1.06],parry:[-2.46,3.19,.99],lock:[-.98,3.48,.93],
    interact:[-4.09,.81,1.03],pause:[-.63,h/u-.62,.84],skip:[-2,h/u-.62,.9]
  }
  const [x,y,s]=points[id]
  return {x:x*u+(x<0?w:0),y:h-y*u,d:s*u}
}

// Resolve collisions in safe-area coordinates, without overwriting the user's
// saved layout. Place fixed controls first, then fit custom positions around them.
export function arrange(w:number,h:number,m:MobileOptions,positions=m.positions){
  const u=Math.min(69,w/13.6,h/7.1)
  const placed=new Map<Button,ReturnType<typeof placement>>()
  const order=ids.slice().sort((a,b)=>Number(!!positions[a])-Number(!!positions[b]))
  for(const id of order){
    const base=placement(id,u,w,h)
    const d=Math.max(32,base.d*(id==='stick'?m.stick:m.size)/100)
    const [fx,fy]=positions[id]??[base.x/w,base.y/h]
    const r=d/2+2
    const x=clamp(fx*w,r,w-r),y=clamp(fy*h,r,h-r)
    let bx=x,by=y
    const fits=(cx:number,cy:number)=>{
      if(cx<r||cy<r||cx>w-r||cy>h-r)return false
      for(const [other,b] of placed){
        if((id==='skip'||other==='skip')&&other!=='pause'&&id!=='pause')continue
        if(Math.hypot(cx-b.x,cy-b.y)<(d+b.d)/2+3)return false
      }
      return true
    }
    if(!fits(x,y)){
      search:for(let radius=3;radius<=Math.max(w,h);radius+=3){
        for(let i=0;i<32;i++){
          const a=i*Math.PI/16
          const cx=x+Math.cos(a)*radius,cy=y+Math.sin(a)*radius
          if(fits(cx,cy)){bx=cx;by=cy;break search}
        }
      }
    }
    placed.set(id,{x:bx,y:by,d})
  }
  return placed
}
