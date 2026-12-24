import { intro } from './dialogue.ts'
import type { World } from '../world.ts'
import { equip } from './equipment.ts'

export const length={escape:18,armour:11}
export type Sequence=keyof typeof length
export const blast=9.5
const sounds:Record<Sequence,[number,string][]>={
  escape:[[.35,'drip'],[1.6,'chain'],[2.9,'watch'],[4.1,'drip'],[5.65,'chain'],[7,'drip'],[8.7,'intro'],
    [blast,'powder'],[9.96,'ground'],[10.36,'ground'],[11.22,'break'],[12.65,'chain'],[13.33,'step'],[14.2,'step'],[14.85,'step'],[15.5,'step']],
  armour:[[.01,'strings'],[.45,'step'],[.88,'step'],[1.58,'click'],[2.45,'plate'],[3.02,'strings2'],[3.63,'raise'],
    [4.28,'plate'],[5.06,'roll'],[5.76,'strings3'],[6.62,'plate'],[7.42,'block'],[8.1,'draw'],[8.46,'victory']]
}
export class Film {
  kind:Sequence
  time=0
  constructor(kind:Sequence){this.kind=kind}
  get caption(){
    if(this.kind==='armour')return this.time>8.55?'THE FALLEN KNIGHT':''
    const i=[.85,3.6,6.4,12.9].filter(v=>this.time>=v).length-1
    return this.time<([3.4,6.2,9.45,16.8][i]??0)?intro[i]:''
  }
  advance(w:World,dt:number,skip=false){
    const c=w.chapter!
    if(c.film!==this)return
    const was=this.time
    this.time+=dt
    if(!skip)for(const [at,name] of sounds[this.kind])if(was<at&&this.time>=at)w.emit(name,w.player)
    if(!skip&&this.time+1e-9<length[this.kind])return
    c.film=undefined
    if(this.kind==='armour'){
      equip(w)
      c.completed=5
      c.save(w,'armoury')
      w.notice('Equipment recovered  ·  Checkpoint',2)
    }else c.save(w,'cell')
    c.refresh(w)
  }
}
