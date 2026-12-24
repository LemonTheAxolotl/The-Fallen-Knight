import * as T from 'three'
import { Actor } from '../actors.ts'
import { Arena, Batch, Masonry, color, gold, iron, rock, surface, v } from '../arena.ts'
import { keyName, type Action } from '../bindings.ts'
import type { Input } from '../input.ts'
import { clamp, offset, smooth, type Point } from '../motion.ts'
import type { World } from '../world.ts'
import { barrels, lessons, route } from './echoConfig.ts'
import { demonstration } from './echoMotion.ts'
import { clear } from './geometry.ts'
import { sense } from './stealth.ts'
import type { Soldier } from './soldier.ts'
import type { Tutorial } from './tutorial.ts'
import { furniture } from './workshop.ts'

const gilded=(opacity=.72)=>new T.MeshBasicMaterial({color:0xffce65,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
function ring(radius:number){
  return new T.Mesh(new T.RingGeometry(radius-.025,radius,64).rotateX(-Math.PI/2),gilded())
}
function grille(width:number){
  const b=new Batch(),g=new T.Group()
  for(let x=-width/2+.06;x<width/2;x+=.295){
    b.box(x,2.5,0,.062,4.94,.072,iron)
    b.pillar(x,0,0,.011,.23,iron,8,5)
    for(const y of [.24,1.18])b.stamp(rock,v(x,y,.09),v(.042,.042,.04),gold)
  }
  for(const y of [.24,1.18,2.68])b.box(0,y,0,width,.107,.15,iron)
  b.finish(g,surface('forged'),true)
  const trim=new T.Mesh(new T.BoxGeometry(width,.023,.17),gilded())
  trim.position.y=.17;g.add(trim)
  return g
}
function vision(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(34*3),3))
  geo.setIndex(Array.from({length:32},(_,i)=>[0,i+1,i+2]).flat())
  const mesh=new T.Mesh(geo,gilded(.19));mesh.frustumCulled=false
  return mesh
}
function cone(mesh:ReturnType<typeof vision>,s:Soldier,w:World){
  const c=w.chapter!,pos=mesh.geometry.getAttribute('position')
  mesh.position.set(s.x,.042,s.z)
  mesh.material.color.set(s.state==='pursue'?0xf52a19:s.suspicion>0?0xffcb23:0xe8d998)
  mesh.material.opacity=s.suspicion>0?.37:.155
  for(let i=0;i<=32;i++){
    const a=s.yaw+(i/16-1)*sense.halfAngle
    let lo=0,hi=s.spec.detect*(c.crouching?sense.quietRange:1)
    for(let j=0;j<6;j++){
      const d=(lo+hi)/2
      if(clear(s,offset(s,a,d),c.walls))lo=d
      else hi=d
    }
    pos.setXYZ(i+1,Math.sin(a)*lo,0,Math.cos(a)*lo)
  }
  pos.needsUpdate=true
}
class Apparition {
  private previous?:ReturnType<typeof demonstration>
  private fading?:ReturnType<typeof demonstration>
  private lesson=''
  actor=new Actor(false)
  glow=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{fade:{value:0}},
    vertexShader:`varying float edge; varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*normal);
        edge=pow(1.-abs(dot(n,normalize(-p.xyz))),2.);
        light=max(0.,dot(n,normalize(vec3(-.4,1.,.5))));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float edge; varying float light; uniform float fade;
      void main(){
        vec3 tint=mix(vec3(.49,.175,.019),vec3(1.6,.82,.17),light)+vec3(2.,1.56,.66)*edge;
        gl_FragColor=vec4(tint,fade*(.32+.23*light+.53*edge));
        #include <colorspace_fragment>
      }`
  })
  dust=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.032,color:0xffdd85,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  constructor(parent:T.Group){
    parent.add(this.actor.root,this.dust)
    this.actor.root.traverse(part=>{
      if(!(part instanceof T.Mesh))return
      part.castShadow=part.receiveShadow=false
      if(part.material.isMeshBasicMaterial){part.visible=false;part.layers.disableAll()}
      else part.material=this.glow
    })
    this.dust.frustumCulled=false
    this.dust.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(96*3),3))
  }
  draw(w:World,e:Tutorial,dt:number){
    const a=this.actor,p=w.player
    if(e.id!==this.lesson){
      this.fading=this.previous
      this.lesson=e.id
    }
    const m=this.fading&&e.age<.16?{...this.fading,alpha:this.fading.alpha*(1-smooth(e.age/.16))}:demonstration(w,e)
    if(e.age>=.16&&this.fading)m.alpha*=smooth((e.age-.16)/.17)
    this.previous=m
    a.root.visible=m.alpha>.001
    a.root.position.set(m.x,m.y,m.z);a.root.rotation.y=m.yaw
    this.glow.uniforms.fade.value=m.alpha
    if(a.root.visible)a.pose({...m,time:w.time,dt,phase:1,hit:0,gold:false})
    const pos=this.dust.geometry.getAttribute('position')
    const finish=e.id==='salute'
    this.dust.material.opacity=finish?smooth((3.83-e.age)/.44):m.alpha
    for(let i=0;i<pos.count;i++){
      const h=(i*.618+w.time*.37)%1,theta=i*1.47+w.time
      const f=finish?smooth((e.age-2.29-i*.005)/.96):0
      const r=(.23+.36*h)*(1-f)+Math.sin(f*Math.PI)*.48
      pos.setXYZ(i,m.x+(p.x-m.x)*f+r*Math.cos(theta),m.y*(1-f)+h*2*(1-f)+1.29*f+.52*Math.sin(f*Math.PI),
        m.z+(p.z-m.z)*f+r*Math.sin(theta))
    }
    pos.needsUpdate=true
  }
}
class Props {
  root=new T.Group()
  spirit=new Apparition(this.root)
  guard=new Actor(false,'guard')
  rubble=new T.Group()
  low=grille(route.grille.w)
  race=grille(route.race.w)
  cover=new T.Group()
  cones=[vision(),vision()]
  dummies:T.Group[]=[]
  goal=ring(.77)
  court=ring(2.47)
  lock=new T.Mesh(new T.RingGeometry(.134,.16,4),gilded())
  constructor(arena:Arena){
    const b=new Masonry(),oak=new Batch(),metal=new Batch()
    for(let i=0;i<6;i++){
      b.box(-1.24+i*.5,.164,0,.49,.31,.4,color(0x968984),.052*Math.sin(i),i*.042)
      b.stamp(rock,v(-1.21+i*.48,.308,0),v(.31,.104,.23),color(0x998a7e))
    }
    b.build(this.rubble)
    this.rubble.position.set(1,0,route.rubble.z)
    this.low.position.set(0,route.clearance,route.grille.z)
    this.low.rotation.z=.016
    for(const o of barrels)furniture(o,oak,metal)
    oak.finish(this.cover,surface('oak'),true);metal.finish(this.cover,surface('forged'),true)
    this.court.position.set(-2,.038,84.4)
    const outline=gilded(.46)
    outline.side=T.BackSide
    for(let i=0;i<3;i++){
      const g=arena.trainingDummy(),rim=ring(.69)
      for(const part of [...g.children[1].children]){
        if(!(part instanceof T.Mesh))continue
        const edge=new T.Mesh(part.geometry,outline)
        edge.scale.set(1.035,1.02,1.045);edge.position.y=-.023
        g.children[1].add(edge)
      }
      rim.position.y=.045;g.add(rim);this.dummies.push(g)
    }
    this.root.add(this.guard.root,this.rubble,this.low,this.race,this.cover,this.goal,this.court,this.lock,...this.cones,...this.dummies)
  }
  draw(w:World,e:Tutorial,dt:number,cam:T.PerspectiveCamera){
    const c=w.chapter!,id=e.id,p=w.player,g=e.goal(w)
    this.spirit.draw(w,e,dt)
    this.goal.visible=!e.training||id==='follow'
    this.goal.position.set(g.x,.04,g.z)
    this.goal.material.opacity=.68+.2*Math.sin(w.time*4)
    if(id==='jump'||id==='crouch'||id==='sprint')this.goal.scale.set(1.8,1,.61)
    else this.goal.scale.setScalar(1)
    this.rubble.visible=id==='move'||id==='jump'
    this.low.visible=id==='crouch'
    this.race.visible=e.cover&&p.z>route.race.z
    this.race.position.set(route.race.x,e.open*2.97,route.race.z)
    this.cover.visible=e.cover
    const guards=id==='hide'?c.remaining.filter(q=>q.home.id==='corridor'):[]
    this.cones.forEach((mesh,i)=>{
      mesh.visible=!!guards[i]
      if(guards[i])cone(mesh,guards[i],w)
    })
    this.court.visible=e.training
    this.guard.root.visible=!!e.spar
    if(e.spar){
      const s=e.spar.guard
      this.guard.root.position.set(s.x,0,s.z);this.guard.root.rotation.y=s.yaw
      this.guard.pose({time:w.time,dt,...s.pose,...s.localVelocity(),phase:1,hit:0,gold:false,rollYaw:0})
    }
    this.lock.visible=id==='lock'&&e.age%route.repeat>.51
    this.lock.position.set(g.x,1.48,g.z+.27);this.lock.quaternion.copy(cam.quaternion)
    this.dummies.forEach((d,i)=>{
      const target=e.targets[i]
      d.visible=!!target&&!e.spar
      if(!d.visible)return
      d.position.set(target.x,0,target.z)
      const demo=e.age%route.repeat-(id==='heavy'?1.59:id==='light'?.72:999)
      const t=Math.min(w.time-e.hitTime,demo<0?999:demo)
      d.children[1].rotation.x=-.22*Math.sin(t*17)*clamp(1-t*2)
    })
  }
}

export class EchoView {
  private props?:Props
  private scene:T.Scene
  private arena:Arena
  private keys=document.getElementById('echoKeys')!
  private check=document.getElementById('echoCheck')!
  private pin=new T.Vector3()
  private last=''
  constructor(scene:T.Scene,arena:Arena){this.scene=scene;this.arena=arena}
  draw(w:World,dt:number,cam:T.PerspectiveCamera,input:Input){
    const c=w.chapter,e=c?.echo
    const active=c&&e&&!c.film&&w.mode==='escape'&&!e.waiting
    if(this.props)this.props.root.visible=!!active
    this.keys.hidden=this.check.hidden=true
    if(!active)return
    if(!this.props){this.props=new Props(this.arena);this.scene.add(this.props.root)}
    this.props.draw(w,e,dt,cam)
    this.check.hidden=e.check<=0
    this.check.style.opacity=String(clamp(e.check*4))
    if(e.id==='salute'||e.check>.38)return
    const g=e.goal(w),id=e.id
    const [label,...actions]=lessons[id]
    const bindings=input.settings.bindings
    const caption=e.detected?'Spotted':id==='gear'?(c.key?'Equip':'Key'):id==='sprint'&&e.race<0?'Reopening':
      e.spar?.demo?'Watch':e.spar&&((e.spar.guard.state==='wind'&&e.spar.guard.progress>(id==='roll'?.87:.98))||
        (e.spar.guard.state==='active'&&!e.spar.guard.spent))?'Now':label
    const touch=input.touch?.enabled
    const signature=caption+(touch?'touch':actions.map(a=>bindings[a]).join())
    if(signature!==this.last){
      this.last=signature
      this.keys.replaceChildren()
      const word=document.createElement('span');word.textContent=caption
      this.keys.append(word)
      for(const action of (touch?[]:actions) as Action[]){
        for(const code of bindings[action].filter(Boolean)){
          const k=document.createElement('kbd');k.dataset.code=code;k.textContent=keyName(code,true)
          this.keys.append(k)
        }
      }
    }
    for(const k of this.keys.querySelectorAll('kbd'))k.classList.toggle('lit',input.lit(k.dataset.code!))
    this.keys.classList.toggle('pulse',caption==='Now')
    this.keys.hidden=false
    const anchor=id==='jump'?{x:g.x+1.03,z:g.z}:id==='crouch'?{x:g.x-1.06,z:g.z}:g
    this.project(anchor,id==='jump'?1.02:id==='crouch'?1.38:2.36,cam,w)
  }
  private project(g:Point,h:number,cam:T.PerspectiveCamera,w:World){
    const v=this.pin.set(g.x,h+.045*Math.sin(w.time*3),g.z).applyMatrix4(cam.matrixWorldInverse)
    const behind=v.z>=0
    v.z=-Math.max(.01,Math.abs(v.z));v.applyMatrix4(cam.projectionMatrix)
    let x=v.x,y=-v.y
    if(behind){x=Math.sign(x||1)*2;y=.48}
    const scale=Math.max(1,Math.abs(x)/.74,Math.abs(y)/.71)
    const edge=scale>1
    this.keys.classList.toggle('edge',edge)
    this.keys.style.setProperty('--turn',Math.atan2(y,x)+'rad')
    this.keys.style.left=(50+50*x/scale)+'%'
    this.keys.style.top=(50+50*y/scale)+'%'
  }
}
