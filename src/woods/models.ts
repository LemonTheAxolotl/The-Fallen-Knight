import * as T from 'three'
import {Batch,v,color,rock,wood,gold,iron,radialMap} from '../arena.ts'
import {Actor} from '../actors.ts'
import {smooth,clamp} from '../motion.ts'
import type {Beast} from './enemies.ts'
import type {Forest} from './forest.ts'

const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.87,side:T.DoubleSide})
const light=new T.MeshBasicMaterial({vertexColors:true})
const pale=color(0xd4c7a4),ebony=color(0x211d20),purple=color(0xbd63ff),green=color(0x50ff9a)
const shadowMap=radialMap(true)
function bone(parent:T.Object3D,x=0,y=0,z=0){
  const m=new T.Group();m.position.set(x,y,z);parent.add(m);return m
}
function shade(root:T.Group,w:number,d:number){
  const s=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowMap,color:0x040407,transparent:true,depthWrite:false,opacity:.87}))
  s.position.y=.08;s.rotation.x=-Math.PI/2;root.add(s)
}
function wolf(e:Beast){
  const root=new T.Group(),body=bone(root),head=bone(body,0,.23,.65),tail=bone(body,0,.1,-.6)
  const alpha=e.species==='alpha',fur=color(alpha?0x443d40:0x747781),ruff=color(alpha?0xb1a795:0x43444b)
  const b=new Batch(),h=new Batch(),eyes=new Batch(),t=new Batch()
  root.scale.setScalar(e.spec.scale)
  shade(root,1.55,3)
  b.stamp(rock,v(0,0,-.19),v(.27,.29,.69),fur)
  b.stamp(rock,v(0,.024,.26),v(.34,.4,.49),ruff)
  b.rod(v(0,.02,.3),v(0,.26,.67),.37,fur,.62,10)
  b.rod(v(0,.22,-.57),v(0,.26,.52),.11,ruff,1.5)
  for(let j=0;j<20;j++){
    const a=j*2.4,x=Math.sin(a),y=Math.cos(a),z=.37+j%3*.1
    b.rod(v(.21*x,.14+.22*y,z),v(.35*x,.08+.45*y,z-.42),.134,j%3?ruff:fur,0,5)
  }
  h.stamp(rock,v(0,.05,.08),v(.254,.247,.31),fur)
  h.rod(v(0,.04,.15),v(0,-.026,.5),.168,fur,.48)
  h.stamp(rock,v(0,-.012,.5),v(.102,.073,.077),ebony)
  h.rod(v(0,-.072,.13),v(0,-.15,.46),.114,pale,.56)
  for(const s of [-1,1]){
    h.rod(v(s*.13,.17,.03),v(s*.23,.466,-.042),.114,ruff,0,4)
    h.rod(v(s*.133,.19,.092),v(s*.22,.42,0),.064,ebony,0,4)
    h.rod(v(s*.071,-.043,.406),v(s*.07,-.155,.417),.03,pale,0)
    h.rod(v(s*.11,.115,.254),v(s*.23,.141,.176),.06,ruff,.65)
    eyes.box(s*.121,.087,.294,.071,.032,.043,color(alpha?0xff4630:0xffc051),.21*s)
  }
  t.rod(v(),v(0,-.17,-.4),.084,fur,1.86)
  t.rod(v(0,-.17,-.4),v(0,-.45,-.88),.156,ruff,.08)
  h.finish(head,matte,true);eyes.finish(head,light);t.finish(tail,matte,true);b.finish(body,matte,true)
  const legs:{hip:T.Group,knee:T.Group,s:number,front:number}[]=[]
  for(const s of [-1,1])for(const front of [-1,1]){
    const hip=bone(body,.166*s,-.01,.39*front),knee=bone(hip,0,-.364,-.097*front)
    const thigh=new Batch(),shin=new Batch()
    thigh.stamp(rock,v(0,-.105,0),v(.143,.284,.187),fur)
    thigh.rod(v(),knee.position,.131,fur,.58);thigh.finish(hip,matte,true)
    shin.rod(v(),v(0,-.18,.09*front),.08,fur,.69)
    shin.rod(v(0,-.18,.09*front),v(0,-.333,.1*front),.053,pale)
    shin.stamp(rock,v(0,-.34,.1*front+.048),v(.084,.067,.143),pale)
    shin.finish(knee,matte,true);legs.push({hip,knee,front,s})
  }
  let stride=0
  return {root,pose(e:Beast,t:number,dt:number){
    const speed=Math.min(1,Math.hypot(e.vx,e.vz)/3.8),u=e.progress
    const coil=e.state==='wind'?smooth(u):0,leap=e.state==='active'?Math.sin(u*Math.PI):0
    const dead=!e.hp?smooth(u):0
    stride+=dt*speed*15
    body.position.y=.766+.052*Math.cos(stride*2)*speed-.21*coil+.29*leap-.54*dead
    body.rotation.set(.13*coil-.16*leap+.11*e.hit,0,1.52*dead)
    head.rotation.x=.09*Math.sin(t*3)-.23*coil-.12*leap
    tail.rotation.y=.32*Math.sin(t*5);tail.rotation.x=.25*speed-.34*coil
    for(const {hip,knee,s,front} of legs){
      const a=stride+(s*front>0?Math.PI:0)
      hip.rotation.x=.67*speed*Math.sin(a)-.93*front*leap-.33*front*coil
      knee.rotation.x=front*(.76*speed*Math.max(0,Math.cos(a))+.81*coil)
    }
  }}
}
function giant(king:boolean){
  const root=new T.Group(),base=bone(root),chest=bone(base,0,2.14),head=bone(chest,0,2.48,.36)
  const bark=color(0x674630),oak=color(0x392623),moss=color(0x5d7638),cloth=color(0x532748)
  const b=new Batch(),h=new Batch(),eyes=new Batch(),g=new Batch()
  const arms:{arm:T.Group,elbow:T.Group,s:number}[]=[],legs:{hip:T.Group,knee:T.Group,s:number}[]=[]
  root.scale.setScalar(king?1:.68)
  shade(root,5,4)
  b.pillar(0,-.4,0,.58,2.13,oak,1.45,12)
  b.stamp(rock,v(0,1.59,0),v(1.29,.79,.78),bark)
  b.pillar(0,.09,0,.77,.25,gold,1,14)
  for(let j=0;j<17;j++){
    const a=j*Math.PI*2/17,x=Math.sin(a),z=Math.cos(a)
    b.rod(v(x*.55,.13,z*.59),v(x*1.16,1.92,z*.62),.157,j%3?bark:wood,1.42,6)
    b.rod(v(.66*x,.13,.63*z),v(x*.92,-1.12+.36*Math.sin(j*5),z*.91),.18,j%2?cloth:oak,.25,5)
    b.stamp(rock,v(x,1.91,.62*z),v(.46,.31,.39),moss)
    if(j%2)g.rod(v(x*.8,.53,z*.76),v(x*1.04,1.77,z*.86),.046,purple,.21,4)
  }
  h.stamp(rock,v(0,.18,.03),v(.68,.75,.66),oak)
  h.rod(v(0,.32,.27),v(0,-.51,.64),.42,king?pale:bark,.28,7)
  if(king)h.pillar(0,.55,0,.62,.22,gold,1.13,12)
  for(let j=0;j<9;j++){
    const x=Math.sin(j*.698),z=Math.cos(j*.698)
    if(king)h.rod(v(.57*x,.6,.57*z),v(.69*x,1.16+.19*Math.cos(j),.65*z),.137,gold,0,4)
    else h.stamp(rock,v(.51*x,.66,.51*z),v(.58,.58+.21*x,.54),moss)
    h.rod(v(.46*x,-.09,.43*z),v(.31*x,-1.1+.25*x,.63*z),.14,bark,0,6)
  }
  for(const s of [-1,1]){
    // Inlaid breastplate ribs and branching fissures beneath the bark.
    for(let j=0;j<5;j++){
      const y=.53+j*.243
      b.rod(v(s*.085,y,.795),v(s*(.66+.073*j),y+.26,.49),.088,king?gold:wood,.47,5)
      const a=v(.12*s,y,.807),p=v(.29*s,y+.21,.786)
      g.rod(a,p,.029,purple,.75,5);g.rod(p,v(.42*s,y+.27,.728),.021,purple,.04,4)
    }
    h.rod(v(.09*s,.29,.59),v(.65*s,.46,.42),.17,king?pale:bark,.55,5)
    h.rod(v(.49*s,.15,.45),v(.29*s,-.54,.65),.15,bark,.32,5)
    eyes.box(.264*s,.156,.622,.237,.073,.094,green,.28*s)
    let last=v(.44*s,.53,0)
    for(let j=1;j<=(king?6:2);j++){
      const next=v(s*(.46+.52*j-.026*j*j),.56+j*.145+.044*j*j,-.32*Math.sin(j*.53))
      h.rod(last,next,.25-.03*j,king?pale:wood,.72,7)
      const fork=last.clone().add(v(s*(.06*j-.42),.74+.14*Math.sin(j),.11))
      h.rod(last,fork,.133,king?pale:bark,.3,6)
      h.rod(fork,fork.clone().add(v(.21*s,.51,.12)),.067,pale,0)
      if(j%2===0)h.rod(last,last.clone().add(v(.1,-.51-.08*j,0)),.043,moss,.24)
      last=next
    }
    const hip=bone(base,.54*s,2.09),knee=bone(hip,.21*s,-1,.18),thigh=new Batch(),shin=new Batch()
    thigh.rod(v(),knee.position,.44,bark,.78)
    shin.rod(v(),v(.07*s,-.93,-.135),.324,oak,1.2)
    shin.stamp(rock,v(0,0,.07),v(.417,.414,.36),wood)
    for(let i=-2;i<=2;i++)shin.rod(v(.11*i,-.75,-.091),v(i*.21,-1,.63-.11*Math.abs(i)),.194,bark,.02)
    thigh.finish(hip,matte,true);shin.finish(knee,matte,true);legs.push({hip,knee,s})
    const arm=bone(chest,s*1.07,1.69),elbow=bone(arm,.34*s,-1.01,.12),upper=new Batch(),fore=new Batch()
    upper.rod(v(),elbow.position,.44,oak,.68)
    upper.stamp(rock,v(),v(.75,.61,.75),bark)
    for(let j=0;j<9;j++){
      const x=.43*Math.cos(j*2.4),z=.42*Math.sin(j*2.4)
      upper.rod(v(x,.06,z),v(x+.37*s,.6+.57*Math.cos(j),z),.18,j%2?wood:moss,.1,6)
      fore.rod(v(x*.5,0,z*.5),v(x,-.9,z+.31),.144,j%3?bark:wood,.58)
      if(j%2)upper.rod(v(x,.04,z),v(x+.31*s,-1-j*.086,z),.053,moss,.18)
    }
    fore.rod(v(),v(0,-1,.32),.29,oak,1.36)
    fore.pillar(0,-.91,.29,.446,.23,gold)
    for(let j=-2;j<=2;j++)fore.rod(v(j*.113,-1,.41),v(j*.112,-1.48,.58-.046*j*j),.117,bark,.69)
    upper.finish(arm,matte,true);fore.finish(elbow,matte,true)
    arms.push({arm,elbow,s})
  }
  const spear=bone(arms[0].elbow,0,-1.17,.45),shaft=new Batch()
  shaft.pillar(0,-2,0,.088,5.74,wood)
  for(let i=0;i<6;i++)shaft.pillar(0,2.76+i*.12,0,.14,.056,gold)
  shaft.pillar(0,3.49,0,.357,1.4,iron,0,5)
  for(const s of [-1,1])shaft.rod(v(0,3.12,0),v(.54*s,3.92,0),.126,gold,.05)
  shaft.pillar(0,-2.42,0,.028,.52,gold,5)
  shaft.finish(spear,matte,true);spear.visible=king
  b.finish(chest,matte,true);h.finish(head,matte,true)
  const curse=g.finish(chest,light),gaze=eyes.finish(head,light)
  const iris=new T.MeshBasicMaterial({color:0x54ffab})
  gaze.material=iris
  const axis=v(0,1,0),aim=v(),q=new T.Quaternion()
  let stride=0
  return {root,pose(e:Beast,t:number,dt:number,f:Forest){
    const walking=clamp(Math.hypot(e.vx,e.vz)/2.7),u=e.progress
    const s=e.state,m=king?f.guardian.move:e.turn%2?'sweep':'slam'
    const wind=s==='wind'?smooth(u):s==='active'?1-smooth(u):0
    const strike=s==='active'?smooth(u):s==='recover'?1-smooth(u):0
    const slam=m==='slam'||m==='roots',sweep=m==='sweep',cast=['wave','burst','call'].includes(m)
    const end=king&&f.film?.kind==='seal',fall=end?smooth(t/3):!e.hp?smooth(u):0
    const rise=king&&f.film?.kind==='rise'?1-smooth(t/3.4):0
    stride+=dt*walking*4.6
    base.position.y=-6*rise-1.27*fall-.17*wind+.05*Math.sin(2*stride)*walking
    base.rotation.x=king?0:fall*1.33
    chest.rotation.set(.08+.036*Math.cos(t*2)+.39*fall+.28*strike-.19*wind+.19*e.hit,sweep?1.39*(strike-wind):0,.04*Math.sin(stride)*walking)
    head.rotation.x=.11+.14*wind-.26*fall
    curse.visible=!end||t<2.7
    iris.color.set(end&&t>2.6?0x84ffe2:king&&f.guardian.phase===3?0xd67aff:0x47ff9d)
    for(const {hip,knee,s} of legs){
      const stomp=m==='stomp'&&s>0?wind:0
      hip.rotation.x=.36*Math.sin(stride)*s*walking-1.08*stomp-.48*fall
      knee.rotation.x=.36*Math.max(0,-s*Math.sin(stride))*walking+.91*stomp+.99*fall
    }
    for(const {arm,elbow,s} of arms){
      arm.rotation.z=s*(.17+.42*wind+.82*(cast?wind:0))
      arm.rotation.x=-.24+(s<0||!king||cast?-(slam||cast?2.27:1.04)*wind-.54*strike:0)+s*.28*Math.sin(stride)*walking
      elbow.rotation.x=-.31-.16*wind
    }
    spear.rotation.set(.74+(sweep?1.96:slam?2.03:1.09)*wind+1.96*strike,0,.08+.45*fall)
    if(end){
      const fall=smooth(t/1.65)
      if(spear.parent!==root)root.add(spear)
      spear.position.set(-1.46-fall,1.97-1.86*fall,1.6)
      spear.rotation.set(.14+1.43*fall,0,.09)
      spear.visible=t<7
    }else {spear.visible=king;spear.position.y=-1.17}
    if(king&&!end){
      const hand=arms[0].elbow
      if(spear.parent!==hand){hand.add(spear);spear.position.set(0,-1.17,.45)}
      const weight=wind+strike
      if(weight>0&&(sweep||slam||m==='rush')){
        const arc=sweep?3.48*(strike-.5):0
        const pitch=slam?1.43-1.97*(s==='wind'?0:s==='active'?smooth(u*3.8):1):-.22
        aim.set(Math.sin(arc)*Math.cos(pitch),Math.sin(pitch),Math.cos(arc)*Math.cos(pitch))
        // Transform the desired attack direction into the animated hand frame.
        q.copy(chest.quaternion).multiply(arms[0].arm.quaternion).multiply(hand.quaternion)
        aim.applyQuaternion(q.invert()).normalize()
        spear.quaternion.slerp(q.setFromUnitVectors(axis,aim),weight)
      }
    }
    base.visible=!end||t<7.7
    base.scale.setScalar(end?1-smooth((t-6.7)/1):1)
  }}
}
function human(e:Beast){
  const a=new Actor(false,e.kind),shade=e.species==='shade',dark=shade||e.species==='knight'
  const hood=new Batch(),g=new Batch(),cloak=new Batch()
  const fabric=color(shade?0x252035:dark?0x422441:e.kind==='archer'?0x385439:0x914023)
  hood.stamp(rock,v(0,.07,-.044),v(.231,.23,.23),fabric)
  for(const s of [-1,1]){
    hood.rod(v(s*.144,.114,0),v(s*.181,-.23,.058),.09,fabric,1.26,7)
    if(dark){
      hood.rod(v(.11*s,.13,0),v(.245*s,.35,-.1),.063,iron,.06)
      g.box(.069*s,-.01,.176,.084,.028,.039,purple,s*.18)
    }
    cloak.tri(v(0,.54,-.239),v(s*.31,.49,-.16),v(s*.42,shade?-.93:-.49,-.42),fabric)
  }
  hood.finish(a.helmetMount,matte,true);cloak.finish(a.chestMount,matte,true)
  if(dark)g.finish(a.helmetMount,light)
  if(shade){
    const ghost=new T.MeshBasicMaterial({color:0x7d55ac,transparent:true,opacity:.66})
    a.root.traverse(m=>{if(m instanceof T.Mesh&&!m.material.isMeshBasicMaterial)m.material=ghost})
  }
  return {root:a.root,pose(e:Beast,t:number,dt:number){
    a.elevation=a.root.position.y
    if(shade)a.root.position.y+=.23+.1*Math.sin(3*t)
    a.pose({time:t,dt,...e.pose,...e.localVelocity(),rollYaw:0,phase:1,gold:false,hit:e.hit})
  }}
}
export function rig(e:Beast){
  return e.wolf?wolf(e):e.species==='king'||e.species==='wood'?giant(e.species==='king'):human(e)
}
