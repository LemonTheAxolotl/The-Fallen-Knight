import assert from 'node:assert/strict'
import test from 'node:test'
import { angle, distance } from '../src/motion.ts'
import { neutral, type Controls } from '../src/knight.ts'
import { World } from '../src/world.ts'
import { T } from '../src/tuning.ts'
import { sites } from '../src/chapter/layout.ts'
import { objective } from '../src/chapter/objectives.ts'
import { Soldier } from '../src/chapter/soldier.ts'
import { loadCheckpoint, saveCheckpoint } from '../src/chapter/checkpoints.ts'

function act(w:World,c:Partial<Controls>={},seconds=T.step){
  for(let i=0;i<Math.round(seconds/T.step);i++)w.step({...neutral(),...c})
}
function game(skip=true){
  const w=new World()
  w.campaign()
  w.chapter!.practice=true
  if(skip)act(w,{jump:true})
  return w
}
function go(w:World,x:number,z:number){
  const p=w.player
  for(let i=0;i<800&&distance(p,{x,z})>.036;i++)
    act(w,{yaw:angle(p,{x,z}),z:1})
  assert.ok(distance(p,{x,z})<.04,'blocked at '+p.x+', '+p.z)
}
function approach(w:World){
  const c=w.chapter!
  act(w,{crouch:true})
  go(w,1,110.9)
  assert.equal(objective(w).text,'Avoid the prison guards.')
  go(w,3,109)
  go(w,3,98)
  assert.equal(objective(w).text,'Find the armoury key.')
  go(w,4,95.3)
  act(w,{interact:true})
  assert.equal(objective(w).text,'Reach the armoury.')
  go(w,1.4,95.3)
  go(w,1.4,85)
  assert.ok(c.key&&!c.equipped)
  assert.equal(objective(w).text,'Recover your equipment.')
  assert.ok(c.party.every(e=>e.state==='patrol'&&e.hp===e.spec.hp))
  assert.equal(w.player.hp,100)
  act(w,{interact:true})
  assert.equal(c.film?.kind,'armour')
}

test('both films finish once, with the same result on skip and normal playback through a stealth escape',()=>{
  for(const skip of [false,true]){
    const w=game(false),c=w.chapter!
    const opening=c.film!
    act(w,{x:1,attack:true},.5)
    assert.equal(w.player.x,sites.start.x)
    if(skip)act(w,{jump:true})
    else act(w,{},17.51)
    assert.equal(c.checkpoint?.stage,'cell')
    assert.equal(w.player.potions,0)
    assert.equal(w.player.action,'idle')
    assert.equal(c.film,undefined)
    assert.equal(w.events.filter(e=>e.name==='powder').length,skip?0:1)
    approach(w)
    const gear=c.film!
    if(skip)act(w,{jump:true})
    else act(w,{},11.01)
    assert.equal(c.film,undefined)
    assert.equal(c.equipped,true)
    assert.equal(w.player.potions,3)
    assert.equal(c.crouching,false)
    assert.equal(c.checkpoint?.stage,'armoury')
    assert.equal(c.checkpoint?.completed,5)
    w.player.potions=1
    opening.advance(w,1,true);gear.advance(w,1,true)
    assert.equal(w.player.potions,1)
    assert.equal(c.checkpoint?.stage,'armoury')
    act(w,{block:true})
    assert.equal(w.player.action,'block')
  }
})

test('prisoner strikes, heavy, kick, club and equipment restrictions',()=>{
  for(const [action,damage] of [['light',12],['heavy',26],['kick',18],['club',20]] as const){
    const w=game(),p=w.player,c=w.chapter!
    w.wrath=100
    act(w,{block:true,wrath:true})
    assert.equal(p.action,'idle')
    w.wrath=0
    if(action==='club'){
      Object.assign(p,{x:-1.55,z:97.7})
      act(w,{interact:true})
      assert.ok(c.club)
    }
    Object.assign(p,sites.start)
    const e=new Soldier('guard',1,p.z-1.1)
    c.party=[e];c.refresh(w)
    if(action==='kick')act(w,{parry:true})
    else if(action==='heavy'){act(w,{attack:true,held:true},.38);act(w)}
    else act(w,{attack:true})
    act(w,{},.35)
    assert.equal(e.hp,60-damage)
    assert.equal(w.wrath,0)
  }
  const w=new World()
  assert.equal(w.player.potions,3)
  act(w,{block:true})
  assert.equal(w.player.action,'block')
})

test('watch investigates footsteps and loses sight behind the crates',()=>{
  const w=game(),c=w.chapter!,p=w.player
  const e=new Soldier('guard',-3,106,-3,104)
  e.yaw=Math.PI
  c.party=[e];c.refresh(w)
  Object.assign(p,{x:-3,z:110})
  act(w,{},.5)
  assert.equal(e.state,'patrol')
  act(w,{sprint:true,z:1},.11)
  assert.equal(e.state,'investigate')
  assert.ok(e.suspicion>0&&e.suspicion<1)
  Object.assign(p,{x:2,z:109})
  act(w,{},4)
  assert.equal(e.state,'patrol')
  assert.equal(p.hp,100)
  Object.assign(e,{x:-3,z:106,yaw:0})
  Object.assign(p,{x:-3,z:109})
  act(w,{},1.31)
  assert.ok(['pursue','wind'].includes(e.state))
  Object.assign(p,{x:2,z:107.5})
  act(w,{},5.5)
  assert.equal(e.state,'patrol')
  assert.equal(p.hp,100)
})

test('sprint and crouch cancel each other while diagonal movement remains responsive',()=>{
  const w=game(),c=w.chapter!,p=w.player
  const x=p.x,z=p.z
  act(w,{x:1,z:1,crouch:true})
  assert.equal(c.crouching,true)
  assert.ok(Math.abs(Math.hypot(p.x-x,p.z-z)-1.86*T.step)<.002)
  const crouchX=p.x,crouchZ=p.z
  act(w,{x:1,z:1,sprint:true})
  assert.equal(c.crouching,false)
  assert.ok(Math.hypot(p.x-crouchX,p.z-crouchZ)>1.86*T.step)
})

test('prisoner and equipped deaths restore the saved gear, key and position without repeating films',()=>{
  const data=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v)}})
  try{
    for(const stage of ['cell','key','armoury'] as const){
      const w=game(),c=w.chapter!
      if(stage==='key'){
        Object.assign(w.player,{x:4,z:95.4})
        act(w,{interact:true})
      }
      if(stage==='armoury'){approach(w);act(w,{jump:true})}
      assert.ok(saveCheckpoint(c.checkpoint!))
      w.player.hp=1
      w.incoming({spent:false},'sweep',c.party[0])
      assert.equal(w.mode,'lost')
      for(const save of [c.checkpoint,loadCheckpoint()]){
        assert.ok(save)
        w.campaign(save)
        assert.equal(w.chapter!.film,undefined)
        assert.equal(w.chapter!.key,stage!=='cell')
        assert.equal(w.chapter!.equipped,stage==='armoury')
        assert.equal(w.player.potions,stage==='armoury'?3:0)
        assert.equal(w.player.z,stage==='armoury'?sites.armoury.z:sites.start.z)
        assert.equal(w.player.hp,100)
      }
    }
  }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})
