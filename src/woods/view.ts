import * as T from 'three'
import {v,color,randomStream,Batch} from '../arena.ts'
import {Actor} from '../actors.ts'
import type {World} from '../world.ts'
import {distance,smooth,clamp,type Point} from '../motion.ts'
import {ground} from '../chapter/layout.ts'
import {clear} from '../chapter/geometry.ts'
import type {Quality} from '../mobileSettings.ts'
import {Grove} from './grove.ts'
import {rig} from './models.ts'
import {Beast} from './enemies.ts'
import {dash} from './abilities.ts'
import type {Forest} from './forest.ts'

type Model={mesh:ReturnType<typeof rig>,bar:HTMLDivElement,enemy?:Beast}
const tint=(hex:number,opacity:number)=>new T.MeshBasicMaterial({color:hex,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
function warning(){
  const root=new T.Group(),ring=new T.Mesh(new T.RingGeometry(.957,1,72).rotateX(-Math.PI/2),tint(0xff7f5c,.94))
  const fill=new T.Mesh(new T.CircleGeometry(1,72).rotateX(-Math.PI/2),tint(0xe54774,.21))
  const b=new Batch()
  for(let i=0;i<16;i++){
    b.place(0,0,0,i*2.4)
    b.rod(v(0,0,.79),v(.16,1+i%3*.34,.25+i%4*.12),.148,color(0xb76ce8),0,5)
  }
  const thorns=b.finish(root,new T.MeshLambertMaterial({vertexColors:true}))
  root.add(ring,fill)
  return {root,ring,fill,thorns}
}
class Apparitions{
  echo=new Actor(false)
  gold=tint(0xffc24f,.3)
  motes=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffda82,size:.058,transparent:true,depthWrite:false}))
  dots=new T.BufferAttribute(new Float32Array(240*3),3)
  seal=new T.Group()
  watcher=new Beast('alpha',-6,76,'','')
  lurker=rig(this.watcher)
  constructor(parent:T.Group){
    this.echo.root.traverse(o=>{if(o instanceof T.Mesh&&!o.material.isMeshBasicMaterial)o.material=this.gold})
    this.motes.geometry.setAttribute('position',this.dots);this.motes.frustumCulled=false
    const b=new Batch()
    b.rod(v(0,0,-.04),v(0,0,.04),.23,color(0xffae33),1,16)
    for(const s of [-1,0,1])b.box(s*.09,0,.055,.028,.21,.028,color(0xfff4b6),s*-.29)
    b.finish(this.seal,new T.MeshBasicMaterial({vertexColors:true}))
    parent.add(this.echo.root,this.motes,this.seal,this.lurker.root)
  }
  update(w:World,t:number,dt:number){
    const f=w.chapter!.woods!,p=w.player,d=f.dash,age=dash.cooldown-d.wait
    const shrine=Math.abs(p.z+402)<19&&!f.data.trained,trail=age<.68,end=f.film?.kind==='seal'
    const ghost=this.echo.root
    ghost.visible=shrine||trail;this.motes.visible=ghost.visible||end
    this.seal.visible=end&&t>=5.5&&t<9
    this.lurker.root.visible=f.film?.kind==='road'&&t>=9&&t<14.6
    if(this.lurker.root.visible){
      const a=smooth((t-12)/2.4),q=this.watcher
      q.vx=-a*5
      this.lurker.root.position.set(-4.71-a*5,ground(-76),-76-a*3)
      this.lurker.root.rotation.y=.37-2.6*a;this.lurker.pose(q,t,dt,f)
    }
    if(!this.motes.visible)return
    const cycle=t%3.6,k=smooth((cycle-1)/.25)
    const x=trail?d.origin.x:2.4,z=trail?d.origin.z:-399.5-5*k
    if(ghost.visible){
      this.gold.opacity=trail?.36*(1-age/.68):.25*clamp(3.6-cycle)
      this.echo.elevation=ground(z);ghost.position.set(x,ground(z),z)
      ghost.rotation.y=trail?d.yaw:Math.PI
      this.echo.pose({time:t,dt,action:'idle',t:0,moveX:0,moveZ:1,rollYaw:0,phase:1,gold:true,hit:0})
    }
    const king=f.king
    if(end&&king){
      const a=smooth((t-5.55)/2)
      this.seal.position.set(king.x+Math.sin(king.yaw)*(1.5+1.78*a),2.3-.97*a+.09*Math.sin(t*3),king.z+Math.cos(king.yaw)*(1.5+1.78*a))
      this.seal.rotation.y=king.yaw+1.22+.4*Math.sin(t*2)
    }
    for(let i=0;i<this.dots.count;i++){
      const u=(i*.371+t*.51)%1,l=i/this.dots.count
      if(end&&king){
        this.dots.setXYZ(i,king.x+Math.sin(i*11)*(1+u*2),l*5+u*3,king.z+Math.cos(i*11)*(1+u*2))
      }else this.dots.setXYZ(i,x+Math.sin(i)*.34+(trail?(p.x-x)*l:0),ground(z)+u*1.86,z+Math.cos(i)*.34+(trail?(p.z-z)*l:5*k*l))
    }
    this.dots.needsUpdate=true
    this.motes.material.opacity=end?smooth((t-4)/3):trail?1-age/.68:.29*k
  }
}
function direct(f:Forest,t:number,cam:T.PerspectiveCamera,player:Actor){
  const film=f.film!
  const at=(x:number,h:number,z:number,a:number,b:number,c:number)=>{
    cam.position.set(x,h,z);cam.lookAt(a,b,c)
  }
  const p=player.root.position
  if(film.kind==='road'){
    p.z=-56-6*clamp(t/12);p.y=ground(p.z)
    if(t<5)at(-4+t*.4,p.y+2+t*.18,-69+t*.7,0,p.y+2.94,p.z+2)
    else if(t<10)at(.1+.22*(t-5),ground(-70)+1.35,-66-(t-5)*.62,3.71,ground(-70)+1,-70)
    else if(t<14.5)at(-1.1-.4*(t-10),ground(-72)+1.23,-72,-5,ground(-76)+1,-76)
    else{
      const a=smooth((t-14.5)/3.5)
      at(-3*(1-a),p.y+1.84+3*(1-a),p.z+3.52+2*(1-a),0,p.y+1.17,p.z-.36-4*(1-a))
    }
  }else if(f.king){
    const e=f.king
    if(film.kind==='rise')at(-5+1.12*t,1.5+t*.35,e.z+11+t*.65,e.x,1.6+smooth(t/3)*1.9,e.z)
    else{
      const x=Math.sin(e.yaw),z=Math.cos(e.yaw)
      p.set(e.x+x*4,0,e.z+z*4);player.root.rotation.y=e.yaw+Math.PI
      if(t<6)at(e.x+Math.sin(e.yaw+.83-t*.069)*7.5,3.1,e.z+Math.cos(e.yaw+.83-t*.069)*7.5,e.x,4.04-t*.25,e.z)
      else if(t<9)at(e.x+z*4+x*2.8,2,e.z-x*4+z*2.8,e.x+x*2.6,1.56,e.z+z*2.6)
      else at(-6+(t-9)*1.8,13+1.44*(t-9),-591-1.5*(t-9),0,11,-619)
    }
  }
  cam.updateMatrixWorld()
}
export class ForestView{
  private scene:T.Scene
  private original:T.Scene['fog']
  private fog=new T.FogExp2(0x728f97,.037)
  private outside=new Map<T.Object3D,boolean>()
  private grove?:Grove
  private actors:Model[]=[]
  private wisps?:Apparitions
  private warnings:ReturnType<typeof warning>[]=[]
  private count=0
  private pollen=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:0xffe598,size:.045,opacity:.94,transparent:true,depthWrite:false}))
  private mist:T.Sprite[]=[]
  private leaves=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xaf8c42}),85)
  constructor(scene:T.Scene){
    this.scene=scene;this.original=scene.fog
    for(const o of scene.children)if(!(o instanceof T.DirectionalLight||o instanceof T.HemisphereLight||o.renderOrder===7))this.outside.set(o,o.visible)
  }
  switchScene(on:boolean){
    if(on&&!this.grove){
      const grove=this.grove=new Grove(),parent=grove.root
      this.wisps=new Apparitions(parent);this.scene.add(parent)
      const r=randomStream(),coords=Float32Array.from({length:1650},(_,i)=>i%3===1?r()*5:r()*44-22)
      this.pollen.geometry.setAttribute('position',new T.BufferAttribute(coords,3))
      this.pollen.material.map=grove.halo
      this.leaves.frustumCulled=false
      parent.add(this.pollen,this.leaves)
      for(let i=0;i<16;i++){
        const m=new T.Sprite(new T.SpriteMaterial({color:0x9fcadc,map:grove.halo,depthWrite:false,transparent:true,opacity:.115}))
        m.scale.set(23,2.6,1);this.mist.push(m);parent.add(m)
      }
    }
    if(this.grove&&on!==this.grove.root.visible){
      if(!on)for(const [m,visible] of this.outside)m.visible=visible
      this.grove.root.visible=on
    }
    this.scene.fog=on?this.fog:this.original
  }
  private mark(q:Point,r:number,active:boolean,thorns=false,wave=false){
    let m=this.warnings[this.count++]
    if(!m){m=warning();this.warnings.push(m);this.grove!.root.add(m.root)}
    m.root.visible=true;m.root.position.set(q.x,ground(q.z)+.115,q.z)
    m.root.scale.set(r,1,r);m.fill.visible=!wave;m.fill.material.opacity=active?.47:.18
    m.ring.material.color.set(active?0xffcbfa:0xff7862);m.thorns.visible=thorns&&active
  }
  private telegraph(e:Beast,f:Forest){
    if(e.mark)this.mark(e.mark,.85,false)
    if(!e.attacking)return
    const active=e.state==='active'
    if(e.species==='wood'&&e.turn%2===0)this.mark(e,4.5,active,true)
    if(e!==f.king)return
    const g=f.guardian
    if(g.move==='roots')for(const q of g.marks)this.mark(q,2,active,true)
    if(g.move==='wave')this.mark(e,active?g.radius(e):1.8+e.progress,active,false,true)
    if(g.move==='stomp'||g.move==='burst')this.mark(e,g.radius(e),active,g.move==='burst')
    if(g.move==='rush'||g.move==='slam')for(let j=1;j<=(g.move==='rush'?10:5);j++)this.mark({x:e.x+j*Math.sin(e.yaw),z:e.z+j*Math.cos(e.yaw)},.55,active)
  }
  draw(w:World,dt:number,cam:T.PerspectiveCamera,player:Actor,quality:Quality,warnings:boolean){
    const c=w.chapter,f=c?.woods,p=w.player
    for(const a of this.actors){
      a.bar.hidden=true;a.mesh.root.visible=false
      if(!f||!a.enemy||!c?.party.includes(a.enemy)||distance(p,a.enemy)>31||(!a.enemy.hp&&a.enemy.progress===1))a.enemy=undefined
    }
    if(!f||!c)return
    const grove=this.grove!,t=f.film?.time??w.time,low=quality==='low',d=-p.z
    for(const m of this.outside.keys())m.visible=false
    if(f.film)direct(f,t,cam,player)
    grove.update(f,d,t+(c.rest?.time??0),low,!!c.rest)
    const heal=f.film?.kind==='seal'?smooth((t-2)/7):0,rot=smooth((d-399)/66)*(1-heal)
    this.fog.color.set(0x7795a1).lerp(color(0x614b79),rot).lerp(color(0xf8c990),heal)
    this.fog.density=.035+.009*rot-.018*heal
    this.pollen.position.set(p.x+Math.sin(t),ground(p.z)+.26*Math.sin(t*2),p.z+Math.cos(t))
    this.pollen.geometry.setDrawRange(0,low?200:550)
    this.leaves.count=low?28:85
    for(let i=0;i<this.leaves.count;i++){
      const pos=v(p.x+Math.sin(i*532)*12+Math.sin(t+i),ground(p.z)+9-((t+i*1.72)%9.5),p.z+Math.sin(i*154)*16)
      this.leaves.setMatrixAt(i,new T.Matrix4().compose(pos,new T.Quaternion().setFromEuler(new T.Euler(t*2+i,t+i,0)),v(.053,.013,.109)))
    }
    this.leaves.instanceMatrix.needsUpdate=true
    this.mist.forEach((o,i)=>{
      const z=-Math.floor((d+24)/3)*3+i*3
      o.position.set(8*Math.sin(i*3.52+t*.18),ground(z)+.43,z)
    })
    this.wisps!.update(w,t,dt)
    this.count=0;for(const m of this.warnings)m.root.visible=false
    for(const e of c.party as Beast[]){
      const gap=distance(e,p)
      if(f.film?.kind==='road'||w.mode==='results'||(gap>(low?20:31)&&e!==f.king)||(!e.hp&&e.progress===1))continue
      let a=this.actors.find(a=>a.enemy===e)??this.actors.find(a=>!a.enemy&&a.mesh.root.name===e.species)
      if(!a){
        const mesh=rig(e),bar=document.createElement('div')
        mesh.root.name=e.species;grove.root.add(mesh.root)
        bar.className='foe';bar.innerHTML='<span></span><div></div>';bar.hidden=true
        document.getElementById('hud')!.appendChild(bar)
        a={mesh,bar};this.actors.push(a)
      }
      const {mesh,bar}=a
      mesh.root.visible=true;mesh.root.position.set(e.x,ground(e.z),e.z);mesh.root.rotation.y=e.yaw
      mesh.pose(e,t,a.enemy===e?dt:.2,f);a.enemy=e
      this.telegraph(e,f)
      if(!e.hp||e===f.king||gap>16||!clear(p,e,c.walls)||!clear(cam.position,e,c.walls))continue
      const point=v(e.x,ground(e.z)+(e.wolf?1.52:e.species==='wood'?3.22:2.19)*e.spec.scale,e.z).project(cam)
      if(point.z<0||point.z>1)continue
      bar.hidden=false;bar.style.left=(point.x+1)*50+'%';bar.style.top=(1-point.y)*50+'%'
      bar.classList.toggle('danger',warnings&&e.state==='wind')
      bar.firstElementChild!.textContent=(warnings&&e.state==='wind'?'⚠  ':'')+e.spec.name
      ;(bar.lastElementChild as HTMLElement).style.transform='scaleX('+e.hp/e.spec.hp+')'
    }
  }
}
