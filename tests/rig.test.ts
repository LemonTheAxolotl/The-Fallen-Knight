import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Vector3, type Object3D } from 'three'
import { Actor, type Pose } from '../src/actors.ts'
import { T } from '../src/tuning.ts'
import { FollowCamera } from '../src/camera.ts'
import { World } from '../src/world.ts'
import { jumpLift } from '../src/poses.ts'
import { neutral } from '../src/knight.ts'

const idle:Pose = { action:'idle', t:0, dt:1/60, time:0, moveX:0, moveZ:0,
  hit:0, gold:false, rollYaw:0, phase:1 }

// Read posed mesh vertices, independent of the rig's ground contact solver.
// Boxes overestimate penetration when an oblong part is rotated.
function heights(root:Object3D) {
  let low=Infinity, high=-Infinity
  root.traverseVisible(object=>{
    if(!(object instanceof Mesh))return
    const p=object.geometry.getAttribute('position')
    const m=object.matrixWorld.elements
    for(let i=0;i<p.count;i++){
      const y=p.getX(i)*m[1]+p.getY(i)*m[5]+p.getZ(i)*m[9]+m[13]
      low=Math.min(low,y)
      high=Math.max(high,y)
    }
  })
  return { low,high }
}

test('campfire grips release and reconnect while both weapons stay grounded',()=>{
  const a=new Actor(false),tip=new Vector3(),shield=new Vector3()
  for(let i=0;i<=210;i++){
    const time=i/30
    a.pose({...idle,time,restTime:time,dt:1/30})
    a.root.updateMatrixWorld(true)
    assert.ok(heights(a['body']).low>=-.001,'ground clearance at '+time)
    if(i===90){
      a.tip.getWorldPosition(tip);a['gear'].getWorldPosition(shield)
      assert.ok(Math.abs(tip.y)<.002&&heights(a['gear']).low<.01)
    }
    if(i>=90&&i<=150){
      assert.ok(a.tip.getWorldPosition(new Vector3()).distanceTo(tip)<1e-6)
      assert.ok(a['gear'].getWorldPosition(new Vector3()).distanceTo(shield)<1e-6)
    }
    for(const limb of a['limbs']){
      const item=limb.dir>0?a['gear']:a['weapon']
      assert.ok(item.visible)
      const gap=limb.hand.position.distanceTo(item.position)
      if(time<1.54||time>=5.77)assert.ok(gap<.001)
      if(time>3.2&&time<5)assert.ok(gap>.35)
    }
  }
})

test('armoured jump loads, guards the chest, catches the landing and remains actionable',()=>{
  const actor=new Actor(false),w=new World(),p=w.player
  const front=actor['limbs'].find(l=>l.dir>0)!,rear=actor['limbs'].find(l=>l.dir<0)!
  const start=p.z
  w.step({...neutral(),jump:true,z:1})
  assert.equal(p.action,'jump')
  let peak=0,touchdown=0
  for(let frame=0;frame<=57;frame++){
    if(frame>0)for(let i=0;i<2;i++){
      w.step({...neutral(),z:1})
      if(p.action==='idle'&&!touchdown){
        touchdown=frame
        const ticks=Math.ceil(T.knight.jump/T.step)
        assert.ok(Math.abs(start-p.z-T.knight.walk*ticks*T.step)<1e-7)
      }
    }
    const y=p.action==='jump'?jumpLift(p.progress):0
    actor.root.position.set(p.x,y,p.z)
    actor.pose({...idle,time:w.time,action:p.action,t:p.progress,...p.localVelocity()})
    actor.root.updateMatrixWorld(true)
    peak=Math.max(peak,y)
    assert.ok(heights(actor['body']).low>-.01,'floor clearance at '+frame)
    if(frame===3){
      assert.ok(actor['body'].position.y<.85)
      assert.ok(front.foot.getWorldPosition(new Vector3()).y<.09)
      assert.ok(rear.foot.getWorldPosition(new Vector3()).y<.09)
    }
    if(frame>=21&&frame<=23){
      const lean=actor['spine'].rotation.x*180/Math.PI
      assert.ok(lean>=25&&lean<=30)
      assert.ok(Math.abs(front.leg.joint.y-rear.leg.joint.y)<.04)
      for(const {leg,foot} of actor['limbs']){
        const thigh=new Vector3(0,1,0).applyQuaternion(leg.top.quaternion)
        const shin=new Vector3(0,1,0).applyQuaternion(leg.base.quaternion)
        const flex=thigh.angleTo(shin)*180/Math.PI
        assert.ok(flex>=80&&flex<=100)
        assert.ok(leg.joint.z>.35&&leg.joint.y>-.21)
        assert.ok(foot.position.z<leg.joint.z-.15)
        assert.ok(foot.rotation.x>.3)
      }
      assert.ok(actor['gear'].position.z>.36&&actor['weapon'].position.z<0)
    }
    if(frame===43)assert.ok(front.foot.position.y<-.74&&rear.foot.position.y<-.74)
    if(frame===50)assert.ok(actor['body'].position.y<.745)
  }
  assert.ok(Math.abs(peak-T.knight.jumpHeight)<.002)
  assert.equal(touchdown,45)
  assert.equal(w.events.filter(e=>e.name==='land').length,1)
  w.step({...neutral(),attack:true})
  assert.equal(p.action,'light')
})

test('the resting guard stands on the paving and fits the exploration frame',()=>{
  const guard=new Actor(false), w=new World(), cam=new FollowCamera()
  guard.root.position.set(w.player.x,0,w.player.z)
  guard.root.rotation.y=w.player.yaw
  guard.root.updateMatrixWorld(true)
  const {low,high}=heights(guard['body'])
  assert.ok(Math.abs(low)<.002 && high>1.79 && high<1.90)
  assert.ok(guard.tip.getWorldPosition(new Vector3()).y>.12)
  cam.view.aspect=16/9
  cam.reset(w)
  cam.view.updateMatrixWorld(true)
  const screen=(y:number)=>new Vector3(w.player.x,y,w.player.z).project(cam.view).y
  const fraction=(screen(high)-screen(low))/2
  assert.ok(fraction>.45 && fraction<.6)
  assert.ok(screen(low)>-.84 && screen(high)<.65)
})

test('boots, helmet and equipment clear the paving through eight rolls and the rising cut',()=>{
  const guard=new Actor(false)
  const hand=guard['limbs'].find(l=>l.dir<0)!.hand
  const point=new Vector3(), hilt=new Vector3()
  for(let i=0;i<8;i++){
    guard.pose({...idle,dt:.2})
    for(let frame=0;frame<=60;frame++){
      const time=frame/60
      const roll=time<=T.roll.duration
      const t=roll?time/T.roll.duration:(time-T.roll.duration)/T.rising.duration
      guard.pose({...idle,time,t,rollYaw:i*Math.PI/4,action:roll?'roll':'rising'})
      guard.root.updateMatrixWorld(true)
      const ground=heights(guard['body']).low
      assert.ok(ground>-.002 && ground<.06,'tumble surface at '+ground)
      assert.ok(heights(guard['head']).low>.02)
      assert.ok(guard.tip.getWorldPosition(point).y>.06)
      assert.ok(hand.getWorldPosition(point).distanceTo(guard.hilt.getWorldPosition(hilt))<.001)
    }
  }
})

test('the knight walks with a forward sword, low shield and grounded stride',()=>{
  const actor=new Actor(false),v=new Vector3()
  let low=Infinity,high=-Infinity
  for(let frame=1;frame<=72;frame++){
    const time=frame/60
    actor.root.position.z=time*T.knight.walk
    actor.pose({...idle,time,moveZ:T.knight.walk})
    if(frame<9)continue
    const y=actor['body'].position.y
    low=Math.min(low,y);high=Math.max(high,y)
    assert.ok(actor['gear'].position.y<0&&actor['gear'].position.x>.27)
    const blade=actor.tip.getWorldPosition(v).sub(actor.hilt.getWorldPosition(new Vector3())).normalize()
    const elevation=Math.asin(blade.y)*180/Math.PI
    assert.ok(elevation>=15&&elevation<=25&&blade.z>.9&&Math.abs(blade.x)<.08)
    assert.ok(actor['limbs'].some(l=>l.planted))
    for(const l of actor['limbs']){
      assert.ok(Math.abs(l.arm.joint.x)<.34)
      assert.ok(l.foot.getWorldPosition(v).y<.19)
    }
  }
  assert.ok(high-low<.04)
  for(let frame=73;frame<=86;frame++){
    actor.pose({...idle,time:frame/60})
    assert.ok(actor['limbs'].some(l=>l.foot.getWorldPosition(v).y<.085))
  }
  actor.pose({...idle,action:'block',time:1.7,dt:.2})
  assert.ok(actor['gear'].position.y>.4)
})

test('supporting boots hold a fixed spot when walking, strafing and sprinting',()=>{
  const guard=new Actor(false)
  for(const [moveX,moveZ] of [[0,T.knight.walk],[0,-T.knight.walk],[T.knight.walk,0],[-T.knight.walk,0],[0,T.knight.sprint]]){
    const last=new Map<number,Vector3>()
    let samples=0
    for(let frame=0;frame<90;frame++){
      const time=frame/60
      guard.root.position.set(time*moveX,0,time*moveZ)
      guard.pose({...idle,time,moveX,moveZ})
      for(const limb of guard['limbs']){
        if(!limb.planted){last.delete(limb.dir);continue}
        const ankle=limb.foot.getWorldPosition(new Vector3())
        const previous=last.get(limb.dir)
        if(previous){
          assert.ok(previous.distanceTo(ankle)<.002)
          samples++
        }
        last.set(limb.dir,ankle)
      }
    }
    assert.ok(samples>40)
  }
})

test('sword arcs cross the damaging centreline at the configured reach',()=>{
  const guard=new Actor(false)
  for(const action of ['light','heavy','rising'] as const){
    const tip=(t:number)=>{
      guard.pose({...idle,action,dt:.15,time:t,t})
      return guard.tip.getWorldPosition(new Vector3())
    }
    const start=tip(T.blade.start), end=tip(T.blade.end)
    const mid=tip((T.blade.start+T.blade.end)/2)
    assert.ok(start.x<-.8 && end.x>.8)
    assert.ok(Math.abs(mid.x)<T.blade.width)
    assert.ok(Math.abs(mid.z-T[action].reach)<T.blade.width)
  }
})

test('all knight and Executioner actions retain finite joints and grips',()=>{
  for(const boss of [false,true]){
    const rig=new Actor(boss)
    const actions=boss?['idle','chop','sweep','slam','dash','shed','stagger','dead']:
      ['idle','block','jump','charge','heavy','light','roll','rising','parry','drink','hurt','dead']
    let time=0
    for(const action of actions)for(let i=0;i<=40;i++){
      rig.pose({...idle,time:time+=idle.dt,t:i/40,action,phase:boss?3:1})
      rig.root.updateMatrixWorld(true)
      rig.root.traverseVisible(part=>assert.ok(part.matrixWorld.elements.every(Number.isFinite),action))
    }
  }
})

test('Wrath brings both hands onto the hilt, raises the blade and plants its tip',()=>{
  const guard=new Actor(false)
  const offhand=guard['limbs'].find(l=>l.dir>0)!.hand
  for(let frame=0;frame<=90;frame++){
    const time=frame/60
    guard.pose({...idle,action:'wrath',t:time/T.wrath.wind,time})
    guard.root.updateMatrixWorld(true)
    const tip=guard.tip.getWorldPosition(new Vector3())
    if(frame>23){
      const grip=guard['weapon'].localToWorld(new Vector3(0,-.114,0))
      assert.ok(offhand.getWorldPosition(new Vector3()).distanceTo(grip)<.001)
    }
    assert.ok(tip.y>=0)
    if(frame===60)assert.ok(tip.y>2.9)
    if(frame===90)assert.ok(tip.y<.06)
  }
})
