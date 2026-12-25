import * as THREE from 'three'
import { T } from './tuning.ts'
import { uniform } from './chapter/uniform.ts'
import { enemies, type Kind } from './chapter/enemies.ts'
import * as kit from './gatekeeper.ts'
import { vial } from './armour.ts'
import { WardenCape } from './wardenCape.ts'
import * as guard from './guard.ts'
import * as bare from './chapter/prisoner.ts'
import { harness } from './finishes.ts'
import { Mantle } from './mantle.ts'
import { RestPose } from './chapter/restPose.ts'
import { clamp, smooth, wrap } from './motion.ts'
import { blendStance, ease, grip, guardPose, knightWalk, mix, settleTime, wardenPose, windowed, type Pose, type Stance } from './poses.ts'
export type { Pose } from './poses.ts'

const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z)
const side=vec(1,0,0), up=vec(0,1,0)
function node(parent:THREE.Object3D, y=0,z=0) {
  const child=new THREE.Group()
  child.position.set(0,y,z)
  parent.add(child)
  return child
}
function rotation(yaw:number,pitch:number,twist:number){
  return new THREE.Quaternion().setFromAxisAngle(up,yaw)
    .multiply(new THREE.Quaternion().setFromAxisAngle(side,pitch))
    .multiply(new THREE.Quaternion().setFromAxisAngle(up,twist))
}

// Grounded core and foot shadows even when the sun shadow map is reduced.
const shade=new Uint8Array(64*64*4)
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const r=Math.hypot(x-31.5,y-31.5)/32
  shade.set([255,255,255,Math.round(255*(1-smooth(r))**2)],(64*y+x)*4)
}
const map=new THREE.DataTexture(shade,64,64)
map.magFilter=THREE.LinearFilter
map.needsUpdate=true
const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)
function contact(parent:THREE.Group,w:number,d:number){
  const shadow=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({
    map,color:0x040711,transparent:true,depthWrite:false,opacity:.83,polygonOffset:true,polygonOffsetFactor:-2
  }))
  shadow.scale.set(w,1,d)
  parent.add(shadow)
  return shadow
}

class Chain {
  top:THREE.Group
  base:THREE.Group
  joint=vec()
  length:number
  constructor(parent:THREE.Group,material:THREE.Material,boss:boolean,leg:boolean){
    this.top=node(parent); this.base=node(parent)
    this.length=boss?(leg?.438:.394):(leg?.447:.323)
    const part=(lower:boolean)=>boss?kit.limb(leg,lower):guard.limb(leg,lower)
    part(false).mesh(material,this.top)
    part(true).mesh(material,this.base)
  }
  // Solve a two-link chain. The elbow and knee poles stay on the correct
  // side of the body even when the weapon passes overhead or across the chest.
  reach(start:THREE.Vector3,end:THREE.Vector3,pole:THREE.Vector3){
    const d=start.clone().sub(end), len=d.length()
    d.normalize()
    const b=pole.addScaledVector(d,-d.dot(pole)).normalize()
    const height=Math.sqrt(Math.max(.0001,this.length*this.length-len*len/4))
    this.joint.lerpVectors(start,end,.5).addScaledVector(b,height)
    this.point(this.top,this.joint,start)
    this.point(this.base,end,this.joint)
  }
  private point(bone:THREE.Group,from:THREE.Vector3,to:THREE.Vector3) {
    bone.position.copy(from)
    const y=to.clone().sub(from)
    bone.scale.y=y.length()/.414
    y.normalize()
    const z=side.clone().cross(y).normalize()
    if(z.lengthSq()<.1)z.set(0,0,1)
    bone.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z),y,z))
  }
  // The two rigid segments are siblings. Rotate the thigh from the hip,
  // then reconstruct the shin and ankle from the flexed knee in body space.
  fold(hip:THREE.Vector3,foot:THREE.Group,dir:number,weight:number){
    const thigh=THREE.MathUtils.degToRad(70+2*dir)
    const knee=THREE.MathUtils.degToRad(97+dir)
    const pitch=(radians:number)=>new THREE.Quaternion().setFromAxisAngle(side,radians)
    this.top.quaternion.slerp(pitch(-thigh),weight)
    this.base.quaternion.slerp(pitch(knee-thigh),weight)
    this.joint.copy(hip).addScaledVector(up.clone().applyQuaternion(this.top.quaternion),-this.length)
    this.top.position.copy(this.joint)
    foot.position.copy(this.joint).addScaledVector(up.clone().applyQuaternion(this.base.quaternion),-this.length)
    this.base.position.copy(foot.position)
    foot.quaternion.slerp(pitch(THREE.MathUtils.degToRad(24-dir*2)),weight)
  }
}

export class Actor {
  elevation=0
  root=new THREE.Group()
  private frame=node(this.root)
  private shadow=contact(this.frame,2.18,1.68)
  private body=node(this.frame)
  private spine=node(this.body)
  private pelvis=node(this.body)
  private head=node(this.spine,.739)
  get helmetMount(){return this.head}
  get chestMount(){return this.spine}
  private weapon=node(this.body)
  readonly hilt=node(this.weapon)
  readonly tip:THREE.Group
  private gear=node(this.body)
  private metal=harness()
  private cloth?:Mantle
  private cape?:WardenCape
  private eyes?:ReturnType<typeof kit.embers>
  private sword?:THREE.Mesh
  private flask?:THREE.Mesh
  private gleam?:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>
  private limbs
  private stride=0
  private wasWalking=false
  private ducked=false
  private outfits:{metal:THREE.Mesh;cloth?:THREE.Mesh;at:number;offset:number}[]=[]
  private club?:THREE.Mesh
  private settlingFeet=false
  private touchdown=-Infinity
  private flightSpeed=0
  private shieldLag=0
  private shieldPitch=0
  private previousTime=-1
  private lastAction=''
  private transition=0
  private stance?:Stance
  private from?:Stance
  private boss:boolean
  private contacts:{part:THREE.Mesh, points:THREE.TypedArray, gap:number}[]=[]
  constructor(boss:boolean,kind?:Kind) {
    this.boss=boss
    this.root.name=boss?'Executioner':'Guard'
    this.frame.scale.setScalar(boss?1.488:kind?enemies[kind].scale:1)
    const metal=this.metal
    if(!boss)this.head.position.y=.728
    ;(boss?kit.helmet():guard.helmet()).mesh(metal,this.head)
    ;(boss?kit.cuirass():guard.torso()).mesh(metal,this.spine)
    ;(boss?kit.belt():guard.pelvis()).mesh(metal,this.pelvis)
    this.tip=boss?node(this.weapon,1.412,.556):node(this.weapon,guard.bladeLength)
    if(boss) {
      kit.weather(metal)
      this.eyes=kit.embers(this.head)
      this.cape=new WardenCape(this.body)
      kit.axe().mesh(metal,this.weapon)
    } else if(kind){
      uniform(kind,metal,this.head,this.spine,this.gear)
      if(kind!=='archer')guard.sword().mesh(metal,this.weapon).scale.y=kind==='guard'?.86:1
    } else {
      this.sword=guard.sword().mesh(metal,this.weapon)
      const gilt=new THREE.MeshBasicMaterial({color:0xffd86e,side:THREE.DoubleSide})
      this.gleam=guard.gilt().mesh(gilt,this.weapon) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>
      this.gleam.castShadow=false
      this.flask=vial().mesh(metal,this.weapon)
      this.cloth=new Mantle(this.body)
      guard.shield().mesh(metal,this.gear)
    }
    this.limbs=[-1,1].map(dir=>{
      const shoulder=node(this.body), foot=node(this.body), hand=node(this.body)
      ;(boss?kit.shoulder(dir):guard.shoulder(dir)).mesh(metal,shoulder)
      ;(boss?kit.boot():guard.boot()).mesh(metal,foot)
      ;(boss?kit.fist(dir):guard.fist()).mesh(metal,hand)
      // A smaller guard remains under the breakaway plate.
      const uncovered=boss&&dir>0?kit.shoulder(dir,false).mesh(metal,this.body):undefined
      return {
        dir,hand,foot,shoulder,uncovered,planted:false,plant:vec(),launch:vec(),stop:vec(),support:false,
        arm:new Chain(this.body,metal,boss,false),
        leg:new Chain(this.body,metal,boss,true),
        shadow:contact(this.frame,.81,.975)
      }
    })
    if(!boss){
      // Rigid contact surfaces only. The flexible cloak conforms to the floor
      // after the skeleton has settled. Reuse each mesh's position buffer.
      this.body.traverse(part=>{
        if(!(part instanceof THREE.Mesh)||part.parent===this.body)return
        this.contacts.push({part,points:part.geometry.attributes.position.array,
          gap:part.parent===this.head?.03:.008})
      })
    }
    this.pose({action:'idle',time:0,t:0,moveX:0,moveZ:0,dt:0,rollYaw:0,gold:false,phase:1,hit:0})
  }

  // Fit the second costume to the original joints once. Each shot transfers
  // one piece from the rack to the wearer without changing the combat rig.
  private fit(){
    const pair=(bone:THREE.Group,part:guard.Smith|undefined,at:number,offset=0)=>{
      const metal=bone.children.find(m=>m instanceof THREE.Mesh) as THREE.Mesh
      const cloth=part?.mesh(this.metal,bone)
      this.outfits.push({metal,cloth,at,offset})
      if(cloth)this.contacts.push({part:cloth,points:cloth.geometry.attributes.position.array,gap:.008})
    }
    pair(this.head,bare.face(),5.58,.31)
    pair(this.spine,bare.tunic(),2.17,.1)
    pair(this.pelvis,bare.rags(),2.17)
    pair(this.body,undefined,4.92)
    for(const l of this.limbs){
      pair(l.arm.top,bare.sleeve(false,false),4.05)
      pair(l.shoulder,undefined,4.05,.14)
      pair(l.arm.base,bare.sleeve(false,true),3.16)
      pair(l.hand,bare.hand(l.dir),3.16)
      pair(l.leg.top,bare.sleeve(true,false),2.17)
      pair(l.leg.base,bare.sleeve(true,true),2.17)
      pair(l.foot,bare.shoe(),2.17)
    }
    this.club=bare.cudgel().mesh(this.metal,this.weapon)
  }
  private dress(d?:bare.Costume){
    if(!this.club&&d)this.fit()
    if(!this.club)return
    const time=!d?Infinity:d.scene==='armour'?d.time:0
    for(const {metal,cloth,at,offset} of this.outfits){
      metal.visible=time>=at
      if(offset)metal.position.y=offset*(1-ease(at,at+(at===5.58?1.11:.49),time))
      if(cloth)cloth.visible=time<(at===5.58?6.44:at)
    }
    this.gear.visible=time>=7.29
    this.club.visible=!!d?.club&&!d.scene
    if(d){
      this.sword!.visible=time>=7.88
      this.gleam!.visible=false
    }
  }
  displayArmour(t:number){
    if(!this.outfits.length)this.fit()
    for(const {metal,cloth,at} of this.outfits){
      metal.visible=t<at
      if(cloth)cloth.visible=false
    }
    this.gear.visible=t<7.29
    this.gear.position.set(.66,.035,.06);this.gear.rotation.set(-.11,0,.06)
    this.sword!.visible=t<7.88
    this.weapon.position.set(-.74,.62,.035);this.weapon.rotation.set(0,0,Math.PI)
  }
  // During a tumble a boot edge, elbow or pauldron can support the body.
  // Project the actual surface onto the ground normal, independent of yaw.
  private rollHeight(){
    this.body.updateWorldMatrix(true,true)
    let correction=-Infinity
    for(const {part,points,gap} of this.contacts){
      if(!part.visible)continue
      const m=part.matrixWorld.elements, x=m[1], y=m[5], z=m[9]
      let lowest=Infinity
      for(let i=0;i<points.length;i+=3){
        lowest=Math.min(lowest,x*points[i]+y*points[i+1]+z*points[i+2])
      }
      correction=Math.max(correction,this.elevation+gap-m[13]-lowest)
    }
    return this.body.position.y+correction
  }

  pose(p:Pose){
    const {time,action,t,hit,dt}=p, boss=this.boss
    const roll=action==='roll', dead=action==='dead'
    const scale=this.frame.scale.x
    const velocity=Math.hypot(p.moveX,p.moveZ)/scale
    const walking=action==='idle'||action==='block'||action==='charge'||action==='dash'||action==='carryBow'
    const speed=walking?clamp(velocity/(boss?2.11:5.6)):0
    let strideLength=.93+speed*1.191
    if(time<this.previousTime){
      this.stride=this.transition=0
      this.wasWalking=false
      this.settlingFeet=false
      this.touchdown=-Infinity
      this.stance=this.from=undefined
      for(const leg of this.limbs)leg.planted=false
    }
    const jumping=action==='jump'
    if(jumping)this.flightSpeed=clamp(p.moveZ/T.knight.walk,-1,1)
    if(jumping&&this.lastAction!=='jump'){
      for(const leg of this.limbs)leg.launch.copy(leg.foot.position).add(this.body.position)
    }
    if(action!=='idle')this.touchdown=-Infinity
    else if(this.lastAction==='jump'&&this.stance){
      this.touchdown=time
      this.stride=(this.flightSpeed<0?1:.5)-Math.min(3.21,velocity/strideLength)*dt
    }
    const landing=time-this.touchdown
    // Only the player has a sheathed flask. Enemy rigs, combat locomotion
    // and sprinting use their original stride, even when slowed by walls.
    const walk=!!this.flask&&action==='idle'&&landing>=settleTime&&!p.sprinting
      &&velocity>.05&&velocity<=T.knight.walk+.001
    const pace=clamp(velocity/T.knight.walk)
    if(walk){
      // Shorten lateral steps by increasing cadence, keeping support feet fixed.
      strideLength=(1.22+.8*pace)*(1-.24*(p.moveX/velocity)**2)
      if(!this.wasWalking&&this.lastAction==='idle'&&landing-dt>=settleTime&&!this.limbs.some(l=>l.planted))
        this.stride=p.moveZ<0?.75:.25
    }
    if(walking)this.stride=(this.stride+Math.min(3.21,velocity/strideLength)*dt)%1
    let s=walk?knightWalk(this.stride,p.moveZ/velocity,pace):
      boss?wardenPose(p,this.stride,speed):guardPose({...p,landing},this.stride,speed)
    if(p.costume)bare.prisonerPose(s,p,this.stride,clamp(velocity/4.25))
    // Collapse onto the knees, then tip sideways. Keep the haft in both hands.
    const kneel=dead?ease(.085,.421,t):0, fall=dead?ease(.388,.749,t):0
    if(dead) {
      s.advance=.132*kneel
      s.crouch=.42*kneel
      s.bend=-.262*windowed(0,.127,.193,.337,t)+.493*kneel-.245*fall
      s.lean=.15*kneel
      s.neck=.273*kneel
      s.right=boss?grip(-.008,.066,.433,-1.34,1.726,1.608,.221):grip(-.426,-.106,.31,-1.371,1.79,1.353)
      s.left=grip(.294,.216,.429,1.077,.114,.17)
    }
    const low=!!p.costume?.crouch&&action==='idle'
    if(this.lastAction!==action||walk!==this.wasWalking||low!==this.ducked) {
      this.from=this.stance
      this.transition=0
      this.lastAction=action
    }
    this.ducked=low
    // Ease a stopped stride back into the guard stance without snapping
    // both boots together or delaying a new input.
    if(action!=='idle'||velocity>.05||p.sprinting)this.settlingFeet=false
    else if(this.wasWalking){
      this.settlingFeet=true
      for(const l of this.limbs){
        l.stop.copy(l.foot.position).add(this.body.position)
        l.support=l.planted
      }
    }
    this.wasWalking=walk
    this.previousTime=time
    this.transition+=dt
    if(this.transition>=.2)this.settlingFeet=false
    const duration=(jumping||landing<.04) ? .028 : roll?.042:action==='light'||action==='rising'||action==='parry'?.061:dead?.186:
      action==='idle'&&(walk||this.settlingFeet)?.17:.112
    if(this.from&&this.transition<duration&&(!jumping||t<.108))s=blendStance(this.from,s,smooth(this.transition/duration))
    else this.from=undefined
    if(p.gesture){
      const k=p.t
      if(p.gesture==='duck'){
        s.crouch+=.34*k;s.bend+=.53*k;s.neck+=.16*k
      }else{
        const salute=p.gesture==='salute'
        s.bend+=k*(salute?.19:.07)
        s.right=grip(-.31+k*(salute?.26:.05),-.05+k*(salute?.41:.57),
          .22+k*(salute?.1:.26+.15*Math.sin(time*10)),.03,1.94*(1-k)+.06,1)
      }
    }
    const byFire=p.restTime===undefined?undefined:new RestPose(p.restTime,s)
    this.stance=s

    const rest=1-kneel, tuck=s.tuck
    const breath=Math.sin((boss?2.87:2.39)*time)*.013*rest
    const step=walk?0:Math.sin(this.stride*4*Math.PI)*.039*speed
    const stagger=hit*hit*(boss?.094:.15)*rest
    const height=(boss?.905:.955)-s.crouch+step+breath*(boss?1:.37)
    this.body.position.set(s.sway+(walk?0:Math.sin(this.stride*2*Math.PI)*.036*speed),height,s.advance)
    this.body.quaternion.identity()
    if(roll){
      // Rotate around the horizontal travel axis within the upright collider.
      // The inward shoulder leads, then the opposite foot catches the weight.
      const axis=side.clone().applyAxisAngle(up,p.rollYaw)
      const angle=Math.PI*2*ease(.081,.849,t)
      this.body.quaternion.setFromAxisAngle(axis,angle)
      this.body.rotateZ(.294*tuck*Math.sin(2*Math.PI*t))
    }
    if(dead)this.body.rotation.set(.257*fall,0,1.391*fall-.073*windowed(.724,.773,.795,.875,t))
    const striking=action==='light'||action==='heavy'||action==='rising'
    const breathing=action==='idle'&&!boss?breath:0
    this.spine.position.y=breathing*.35
    this.spine.rotation.set(s.bend-stagger-breathing,s.yaw,s.lean+.18*stagger,'YXZ')
    this.pelvis.rotation.x=-.139*s.jump
    this.pelvis.rotation.y=striking?.397*(windowed(.126,.311,.562,.914,t)-windowed(0,.101,.176,.325,t)):s.yaw*.35
    if(walk)this.pelvis.rotation.y=(.036-s.yaw)*.8
    this.head.rotation.set(s.neck-s.bend*.34-stagger,-s.yaw*.571,.018*Math.sin(time)*rest,'YXZ')
    if(boss){
      const brace=action==='idle'?1:0
      const transfer=Math.sin(this.stride*2*Math.PI)*speed
      this.spine.rotation.z+=transfer*.06+breath*.78
      this.spine.rotation.x+=breath*1.3
      this.pelvis.rotation.y-=transfer*.14
      this.head.rotation.y-=s.yaw*.22
      this.head.rotation.x-=breath*1.47+brace*.028
      const light=(1-ease(.09,.66,dead?t:0))*(1+.06*Math.sin(time*4))
      this.eyes!.mat.color.setScalar(1.65*light)
      this.eyes!.glow.opacity=light
    }
    this.metal.emissive.setRGB(hit*.466,hit*.125,hit*.053)

    const r=s.right,l=s.left
    this.weapon.position.set(r.x,r.y,r.z)
    this.weapon.quaternion.copy(rotation(r.yaw,r.pitch,r.twist))
    if(roll) {
      // Draw the blade flat alongside the roll so it never spears the floor.
      const yaw=wrap(p.rollYaw)
      const world=rotation(-1.53+.324*Math.sin(yaw),1.563,1.491)
      this.weapon.quaternion.slerp(this.body.quaternion.clone().invert().multiply(world),windowed(.006,.135,.797,.967,t))
    } else if(dead) {
      // As the wearer falls the wrist rotates independently, laying the blade
      // along the stone instead of driving it through the floor.
      const world=rotation(boss?-.77:-.39,boss?1.692:1.591,1.544)
      this.weapon.quaternion.slerp(this.body.quaternion.clone().invert().multiply(world),ease(.11,.394,t))
    }
    this.gear.position.set(l.x,l.y,l.z)
    const response=this.from===undefined&&dt===0?1:1-Math.exp(-dt*(roll||action==='block'||action==='parry'?58:23))
    this.shieldLag+=(l.yaw-this.shieldLag)*response
    this.shieldPitch+=(l.pitch-this.shieldPitch)*response
    this.gear.rotation.set(this.shieldPitch,this.shieldLag,l.twist,'YXZ')
    byFire?.place(this.body.position,this.weapon,this.gear)
    const bottle=action==='drink'&&t<.938
    if(this.flask)this.flask.visible=bottle
    if(this.sword)this.sword.visible=!bottle
    if(this.gleam){
      const heavy=action==='charge'&&t>=1 || action==='heavy'&&t<.54
      this.gleam.visible=!bottle&&(p.gold||heavy)
      this.gleam.material.color.set(p.gold?0xffdc6b:0xd1ffff)
    }

    this.dress(p.costume)
    // A few joint bounds support the fallen body during the death pose.
    const vertical=up.clone().applyQuaternion(this.body.quaternion.clone().invert())
    let floor=.194
    const support=(point:THREE.Vector3,radius:number)=>{
      floor=Math.max(floor,radius-point.dot(vertical))
    }
    const onSpine=(v:THREE.Vector3)=>v.applyQuaternion(this.spine.quaternion).add(this.spine.position)
    if(dead){
      support(onSpine(vec(0,boss?.758:.728,.01)),boss?.257:.206)
      support(onSpine(vec(0,.344,.014)),boss?.229:.181)
    }
    if(dead&&!boss)for(const [x,y] of [[0,-.428],[0,.389],[.255,.329],[-.255,.329],[.184,-.201],[-.184,-.201]]){
      support(vec(x,y,.164-.778*x*x).applyQuaternion(this.gear.quaternion).add(this.gear.position),.026)
    }
    for(const limb of this.limbs) {
      const {dir,arm,leg,foot,hand,shoulder,uncovered}=limb
      const front=dir>0
      const anchor=onSpine(vec((boss?.306:.226)*dir,boss?.458:.488,0))
      if(walk)anchor.y-=.026
      if(boss){
        const raise=clamp((r.y-.38)*1.95)
        anchor.y+=.069*raise
        anchor.z+=.062*raise
        anchor.x*=1-.134*raise
      }
      shoulder.position.copy(anchor)
      shoulder.rotation.set(s.bend*.22,s.yaw*.461,.097*dir,'YXZ')
      if(walk)shoulder.rotation.z=-.041*dir
      if(jumping){
        shoulder.rotation.x+=(front?-.33:.21)*s.jump
        shoulder.rotation.y-=dir*.17*s.jump
        shoulder.rotation.z-=dir*.053*s.jump
      }
      if(boss)shoulder.rotation.z+=dir*(.36*clamp((r.y-.38)*1.95)-.16)
      if(uncovered){
        const detach=action==='shed'?ease(.502,.937,t):p.phase>=2?1:0
        uncovered.visible=detach>0
        uncovered.position.copy(anchor)
        uncovered.rotation.copy(shoulder.rotation)
        shoulder.visible=detach<1
        shoulder.position.x+=detach*.986
        shoulder.position.y+=.367*Math.sin(Math.PI*detach)-1.334*detach**2
        shoulder.rotation.z+=detach*4.1
        shoulder.scale.setScalar(1-ease(.781,1,detach))
      }
      if(boss) {
        hand.position.set(0,-dir*r.gap,0).applyQuaternion(this.weapon.quaternion).add(this.weapon.position)
        hand.quaternion.copy(this.weapon.quaternion)
        if(front&&action==='shed'){
          const pull=windowed(.117,.345,.561,.812,t)
          hand.position.lerp(anchor.clone().add(vec(.018,.072,.183)),pull)
          const fling=windowed(.53,.643,.697,.924,t)
          hand.position.lerp(vec(.862,.41,.157),fling)
        }
      } else {
        const held=front?this.gear:this.weapon
        hand.position.copy(held.position)
        hand.quaternion.copy(held.quaternion)
        byFire?.hands(hand,dir)
        if(front && s.offhand>0){
          const grip=vec(0,-.114,0).applyQuaternion(this.weapon.quaternion).add(this.weapon.position)
          hand.position.lerp(grip,s.offhand)
          hand.quaternion.slerp(this.weapon.quaternion.clone().multiply(rotation(0,0,Math.PI)),s.offhand)
        }
      }
      const elbow=vec(.632*dir,-1,-.394)
      if(walk)elbow.set(.22*dir,-.44,-1)
      if(p.costume?.crouch&&action==='idle'&&!p.costume.scene)elbow.set(.3*dir,-.67,-.6)
      if(!front&&(jumping||landing<.24)){
        elbow.lerp(vec(-.18,-.42,-1),jumping?ease(0,.18,t):1-ease(.075,.24,landing))
      }
      arm.reach(anchor,hand.position,elbow)
      if(dead){support(anchor,.159);support(hand.position,.116);support(arm.joint,.098)}

      // The stance foot travels backwards by exactly the ground distance per
      // step. Across the shorter swing interval the knee lifts and passes it.
      const f=(this.stride+(front?.5:0))%1
      const stance=walk?.5:boss?.58-.082*speed:.515-.153*speed
      const swing=clamp((f-stance)/(1-stance))
      const walkLift=walk?pace*Math.sin(Math.PI*swing)**2*ease(0,.065,this.transition):0
      const lift=Math.sin(Math.PI*swing)*speed
      // Match the velocity of the planted foot at both ends of the swing.
      const pass=smooth(swing)-.5-(walk?swing*(1-swing)*(1-2*swing):0)
      const travel=(f<stance?.5-f/stance:pass)*strideLength*stance*clamp(velocity/.783)
      const move=walking&&velocity>0?travel/(velocity*scale):0
      const x=dir*(boss?.206:.15)*(1-.264*speed)+p.moveX*move
      const z=dir*((boss?.153:.107)*(1-speed)+s.step*.56)+p.moveZ*move
      const heel=Math.max(0,-dir*s.step)*.254
      foot.position.set(x-this.body.position.x,(boss?.114:.083)-height+lift*(boss?.162:.267)+heel,
        z-s.advance)
      if(walk){
        const across=Math.abs(p.moveX/velocity)
        foot.position.z+=dir*.137*across
        foot.position.y=.083-height+.074*walkLift
      }else if(this.settlingFeet){
        const settle=limb.support?ease(.1,.2,this.transition):ease(0,.1,this.transition)
        foot.position.lerp(limb.stop.clone().sub(this.body.position),1-settle)
        foot.position.y+=.032*Math.sin(Math.PI*settle)*clamp(Math.abs(limb.stop.z-z)*3)
      }
      if(jumping||landing<.11){
        const contact=vec(dir*.154,.083,dir*.071)
        if(jumping){
          // Resolve the last stride entirely during the grounded load.
          contact.lerp(limb.launch,1-ease(0,.085,t))
        }else if(front===(this.flightSpeed>=0)){
          contact.z-=p.moveZ*landing
          contact.x-=p.moveX*landing
        }
        foot.position.lerp(contact.sub(this.body.position),jumping?1:1-ease(0,.11,landing))
      }
      // Lock each stance foot in courtyard space, including a lunge's pushing
      // and catching feet. Release when the heel lifts or the player pivots.
      const upright=!roll&&!dead&&action!=='jump'
      const lock=upright&&landing>=.11&&(striking?(front?t>.345:t<.249):f<stance&&walking&&speed>.03)
      if(lock){
        const footPos=foot.position.clone().add(this.body.position)
        if(limb.planted){
          const local=limb.plant.clone().sub(this.root.position).applyAxisAngle(up,-this.root.rotation.y).divideScalar(scale)
          if(local.distanceTo(footPos)<.251){
            foot.position.x=local.x-this.body.position.x
            foot.position.z=local.z-this.body.position.z
          }else limb.planted=false
        }
        if(!limb.planted)limb.plant.copy(footPos).multiplyScalar(scale).applyAxisAngle(up,this.root.rotation.y).add(this.root.position)
      }
      limb.planted=lock
      if(striking&&front)foot.position.y+=.091*windowed(.05,.156,.214,.345,t)
      if(roll){
        const push=windowed(0,.115,.166,.303,t)
        const plant=windowed(.694,.788,.847,.981,t)
        const reach=(front?.203*plant:-.182*push)
        foot.position.x+=Math.sin(p.rollYaw)*reach
        foot.position.z+=Math.cos(p.rollYaw)*reach
      }
      foot.position.lerp(vec(.144*dir,-.227+.068*dir,.042-.093*dir),tuck)
      foot.position.lerp(vec(.186*dir,-.367,-.383+.113*dir),kneel)
      foot.rotation.set(lift*(boss?.46:.82)*ease(0,.11,landing)+heel*5+tuck*1.017+kneel*1.092,dir*.167,0)
      if(walk){
        foot.rotation.x=walkLift*(.15+.29*Math.cos(Math.PI*swing))*p.moveZ/velocity
        foot.rotation.y=dir*.097
      }
      const hip=vec((boss?.141:.099)*dir,0,0).applyQuaternion(this.pelvis.quaternion)
      if(p.costume?.scene==='escape'){
        const u=p.costume.time
        const sit=1-ease(11.66,13.15,u)
        foot.position.lerp(vec(.206*dir,.083-height,(front?.74:.49)*(1-.64*ease(11,12.19,u))),sit)
        foot.rotation.x=-.56*sit*(1-ease(11,12,u))
      }
      if(action==='kick'&&!front){
        const knee=windowed(.01,.23,.6,.88,t),extension=windowed(.21,.4,.48,.71,t)
        foot.position.lerp(vec(-.104,-.332+.295*extension,.25+.618*extension),knee)
        foot.rotation.x=-.45*knee
      }
      byFire?.feet(foot,this.body.position,dir)
      const sitting=p.costume?.scene==='escape'?1-ease(11.66,13.15,p.costume.time):byFire?.sit??0
      leg.reach(hip,foot.position,vec(dir*(.119+.532*tuck),-.159+1.2*sitting,1))
      if(jumping&&s.jump>0)leg.fold(hip,foot,dir,s.jump)
      if(dead){
        support(leg.joint,boss?.124:.102)
        support(foot.position,boss?.116:.085)
        support(vec(0,boss?-.074:-.047,boss?.224:.195).applyQuaternion(foot.quaternion).add(foot.position),boss?.049:.036)
      }
    }
    if(roll||dead){
      const weight=roll?windowed(0,.168,.768,.964,t):kneel
      this.body.position.y=mix(height,roll?this.rollHeight():floor,weight)
      if(roll){
        // Keep the centre of mass moving steadily as the pelvis circles it.
        const core=vec(0,.012,.19*tuck).applyQuaternion(this.body.quaternion)
        this.body.position.x-=core.x
        this.body.position.z-=core.z
      }
    }
    const trail=jumping?windowed(.03,.229,.78,1.13,t)*(.79+.19*clamp(velocity/T.knight.walk)):0
    this.cloth?.move(time,dt,Math.max(speed,trail),tuck,this.root.rotation.y,this.spine,dead,byFire?.sit)
    this.cape?.update(time,dt,speed,this.root.rotation.y,this.body,this.spine,fall)
    const ground=(.017+this.elevation-this.root.position.y)/scale
    this.shadow.position.set(this.body.position.x-.153*fall,ground,this.body.position.z)
    if(roll){
      const back=onSpine(vec(0,.342,-.105)).applyQuaternion(this.body.quaternion)
      this.shadow.position.x+=back.x*tuck
      this.shadow.position.z+=back.z*tuck
    }
    this.shadow.material.opacity=.749+.21*tuck-.292*clamp(this.root.position.y-this.elevation)
    for(const {foot,shadow} of this.limbs){
      const ankle=foot.position.clone().applyQuaternion(this.body.quaternion).add(this.body.position)
      shadow.position.set(ankle.x,ground+.001,ankle.z+.084)
      shadow.material.opacity=.941*(1-clamp((ankle.y-ground-.083)*2.774))
    }
  }
}
