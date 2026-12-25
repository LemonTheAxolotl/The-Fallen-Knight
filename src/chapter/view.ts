import * as T from 'three'
import { Actor } from '../actors.ts'
import { vial } from '../armour.ts'
import { harness } from '../finishes.ts'
import { angle, distance } from '../motion.ts'
import type { World } from '../world.ts'
import { Ironhold } from './ironhold.ts'
import { ground } from './layout.ts'
import { objective } from './objectives.ts'
import { clear } from './geometry.ts'
import type { Kind } from './enemies.ts'
import type { Soldier } from './soldier.ts'
import { Batch,v,wood,iron } from '../arena.ts'

type Model={actor:Actor;bar:HTMLDivElement;enemy?:Soldier}
function arrow(){
  const b=new Batch()
  b.rod(v(0,0,-.64),v(0,0,0),.018,wood)
  b.rod(v(0,0,-.06),v(0,0,.11),.058,iron,0,4)
  b.box(0,0,-.55,.025,.095,.17,new T.Color(0xffd89b))
  const g=new T.Group()
  b.finish(g,new T.MeshStandardMaterial({vertexColors:true}))
  return g
}

export class ChapterView {
  range=30
  scenery=42
  private level?:Ironhold
  private roster=new Map<Kind,Model[]>()
  private arrows:T.Group[]=[]
  private potions:T.Mesh[]=[]
  private pin=new T.Vector3()
  private scene:T.Scene
  constructor(scene:T.Scene){this.scene=scene}
  draw(w:World,dt:number,cam:T.PerspectiveCamera,yaw:number,warnings:boolean){
    const c=w.chapter,p=w.player
    if(c&&!c.woods&&!this.level)this.level=new Ironhold(this.scene)
    this.level?.update(w,this.scenery)
    const active=c&&!c.bossStarted
    for(const list of this.roster.values())for(const m of list){
      m.actor.root.visible=false;m.bar.hidden=true
      if(!active||!c.party.includes(m.enemy!)||distance(p,m.enemy!)>this.range)m.enemy=undefined
    }
    this.arrows.forEach(m=>m.visible=false);this.potions.forEach(m=>m.visible=false)
    if(!c)return
    const o=objective(w),label=document.getElementById('route')!
    label.textContent=o.name
    document.getElementById('task')!.textContent=o.text
    document.getElementById('coins')!.textContent=c.gold+' gold'+(c.key&&!c.equipped?'   ·   Armoury key':'')+(c.crouching?'   ·   Crouched':'')
    document.getElementById('bearing')!.style.transform='rotate('+(yaw-angle(p,o.goal))+'rad)'
    if(!active)return
    cam.updateMatrixWorld()
    for(const e of c.party){
      if(c.woods)break
      if(distance(e,p)>this.range||(!e.hp&&e.progress===1))continue
      let list=this.roster.get(e.kind)
      if(!list){list=[];this.roster.set(e.kind,list)}
      let m=list.find(a=>a.enemy===e)??list.find(a=>!a.enemy)
      if(!m){
        const actor=new Actor(false,e.kind),bar=document.createElement('div')
        bar.className='foe'
        bar.innerHTML='<span></span><div></div>'
        document.getElementById('hud')!.appendChild(bar)
        this.scene.add(actor.root)
        m={actor,bar};list.push(m)
      }
      const {actor,bar}=m
      const reset=m.enemy!==e;m.enemy=e
      actor.root.visible=true;actor.elevation=ground(e.z)
      actor.root.position.set(e.x,actor.elevation,e.z);actor.root.rotation.y=e.yaw
      actor.pose({time:w.time,dt:reset?.2:dt,...e.pose,...e.localVelocity(),rollYaw:0,phase:1,gold:false,hit:e.hit})
      this.pin.set(e.x,actor.elevation+2.06*e.spec.scale,e.z).project(cam)
      if(!e.hp||this.pin.z>1||this.pin.z<0||distance(p,e)>16||!clear(p,e,c.walls)||!clear(cam.position,e,c.walls))continue
      bar.hidden=false
      bar.style.left=(this.pin.x+1)*50+'%';bar.style.top=(1-this.pin.y)*50+'%'
      bar.classList.toggle('danger',warnings&&e.state==='wind')
      const suspicious=e.state==='investigate'
      bar.classList.toggle('search',suspicious)
      bar.firstElementChild!.textContent=suspicious?'?  Suspicious':(warnings&&e.state==='wind'?'⚠  ':'')+e.spec.name
      ;(bar.lastElementChild as HTMLElement).style.transform='scaleX('+(suspicious?e.suspicion:e.hp/e.spec.hp)+')'
    }
    c.arrows.forEach((a,i)=>{
      if(!this.arrows[i]){this.arrows.push(arrow());this.scene.add(this.arrows[i])}
      const m=this.arrows[i]
      m.visible=true;m.position.set(a.x,a.y,a.z);m.rotation.y=a.yaw
    })
    c.drops.forEach((a,i)=>{
      if(!this.potions[i]){
        const m=vial().mesh(harness(),this.scene)
        m.scale.setScalar(1.73)
        this.potions.push(m)
      }
      const m=this.potions[i]
      m.visible=true;m.position.set(a.x,ground(a.z)+.34+.09*Math.sin(w.time*3),a.z)
      m.rotation.y=w.time
    })
  }
}
