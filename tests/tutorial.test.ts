import test from 'node:test'
import assert from 'node:assert/strict'
import { Tutorial, preference, configure } from '../src/chapter/tutorial.ts'
import { route, sequence, type Lesson } from '../src/chapter/echoConfig.ts'
import { World } from '../src/world.ts'
import { neutral, type Controls } from '../src/knight.ts'
import { equip } from '../src/chapter/equipment.ts'
import { T } from '../src/tuning.ts'
import { distance } from '../src/motion.ts'

function start(step:Lesson='move'){
  const w=new World()
  w.campaign(undefined,false)
  configure(true,step)
  if(sequence.indexOf(step)>=sequence.indexOf('follow'))equip(w)
  w.wrath=43
  const t=Tutorial.attach(w)!
  return {w,t,p:w.player,c:w.chapter!}
}
function run(w:World,seconds:number,input:Partial<Controls>={}){
  for(let i=0;i<Math.round(seconds/T.step);i++)
    w.step({...neutral(),...input})
}
const tap=(w:World,input:Partial<Controls>)=>w.step({...neutral(),...input})
test('real movement, masonry, crouch clearance, cover and timed gate',()=>{
  const {w,c,t,p}=start()
  run(w,2,{z:1})
  assert.equal(t.id,'jump')
  assert.ok(p.z>112.5)
  tap(w,{jump:true})
  run(w,.78)
  assert.equal(t.id,'jump')
  tap(w,{jump:true});run(w,.85,{z:1})
  assert.equal(t.id,'crouch')
  assert.ok(p.z>110.49)
  tap(w,{crouch:true});run(w,.28,{z:1})
  tap(w,{crouch:true,jump:true,sprint:true,roll:true})
  assert.equal(c.crouching,true);assert.equal(p.action,'idle')
  run(w,.35,{z:1})
  assert.equal(t.id,'hide')
  run(w,2.6)
  assert.ok(t.hideRun>=0)
  run(w,.9,{x:1});run(w,3,{z:1})
  assert.equal(t.id,'sprint')
  run(w,3,{z:1})
  assert.ok(p.z>99.45)
  assert.equal(t.id,'sprint')
  for(let i=0;i<500&&t.race>=0;i++)tap(w,{})
  assert.ok(t.race<0)
  run(w,.92,{sprint:true,z:1})
  assert.equal(t.id,'gear')
  assert.ok(p.z<99)
})
test('detection shows red, resets locally and never costs health',()=>{
  const {w,p,t,c}=start('hide')
  const e=c.party[0]
  Object.assign(p,{x:e.x,z:e.z+.98})
  run(w,.48)
  assert.ok(t.detected>0)
  run(w,.7)
  assert.equal(p.hp,100);assert.equal(t.id,'hide')
  assert.ok(p.z>109&&c.crouching&&e.state==='patrol')
})
test('campaign key and armour film lead to real light, charged, block and lock checks',()=>{
  const {w,c,t,p}=start('gear')
  Object.assign(p,{x:4.25,z:95})
  tap(w,{interact:true});assert.ok(c.key)
  Object.assign(p,{x:1.4,z:85});tap(w,{interact:true})
  assert.equal(c.film?.kind,'armour')
  tap(w,{jump:true});tap(w,{})
  assert.equal(t.id,'follow');assert.ok(c.equipped)
  run(w,.55,{x:-1})
  assert.equal(t.id,'light')
  run(w,.85,{z:-1});tap(w,{attack:true});run(w,.56)
  assert.equal(t.id,'light')
  Object.assign(p,route.circle,{yaw:Math.PI})
  tap(w,{attack:true});run(w,.6)
  assert.equal(t.id,'heavy')
  tap(w,{attack:true});run(w,.6);assert.equal(t.id,'heavy')
  run(w,.54,{attack:true,held:true});run(w,.95)
  assert.equal(t.id,'block')
  run(w,.4,{block:true});assert.equal(t.id,'lock')
  tap(w,{lock:true});assert.equal(t.id,'roll')
  assert.equal(c.gold,0);assert.equal(w.wrath,43)
})
test('live instructor misses do not count, safe contact and front parry do',()=>{
  const {w,t,p,c}=start('roll')
  Object.assign(p,{x:-2,z:84.44,hp:1})
  tap(w,{roll:true,x:1});run(w,1)
  assert.equal(t.id,'roll')
  Object.assign(p,{x:-2,z:84.44,yaw:Math.PI})
  run(w,5.2);assert.equal(t.id,'roll');assert.equal(p.hp,1)
  for(const id of ['roll','parry']){
    for(let i=0;i<1800;i++){
      const s=t.spar!
      if(!s.demo&&s.guard.state==='active')break
      tap(w,{})
    }
    assert.equal(t.spar!.guard.state,'active')
    if(id==='roll')tap(w,{roll:true,x:-1})
    else tap(w,{parry:true})
    run(w,.48)
    assert.notEqual(t.id,id)
    Object.assign(p,{x:-2,z:84.44,yaw:Math.PI})
  }
  assert.equal(t.id,'wrath');assert.equal(w.wrath,100)
  assert.equal(w.kills+c.gold+c.drops.length,0)
})
test('Wrath must reach all three, then salute and release the original exit',()=>{
  const {w,c,p,t}=start('wrath')
  assert.equal(t.targets.length,3)
  Object.assign(p,{x:4,z:88})
  tap(w,{wrath:true});run(w,3.8)
  assert.equal(t.id,'wrath');assert.equal(w.wrath,100)
  Object.assign(p,route.circle);tap(w,{wrath:true});run(w,1.6)
  assert.equal(t.id,'salute');assert.equal(w.wrath,43)
  run(w,3);assert.match(w.message,/Only forgotten/)
  run(w,2);assert.equal(c.echo,undefined)
  assert.equal(c.gates.armoury,1)
  assert.equal(w.kills+c.gold+c.drops.length,0)
})
test('skip each step or entire sequence, including mid-cast cleanup',()=>{
  for(const id of sequence.slice(0,-1)){
    const {w,c,t}=start(id)
    t.next(w,true)
    assert.equal(t.id,sequence[sequence.indexOf(id)+1])
    const a=start(id)
    if(id==='wrath')tap(a.w,{wrath:true})
    a.t.stop(a.w)
    assert.equal(a.c.echo,undefined)
    assert.equal(a.w.wrath,43);assert.notEqual(a.p.action,'wrath')
    assert.equal(a.c.bodies.length,a.c.remaining.length+1)
    assert.equal(a.c.gold+c.gold,0)
  }
})
test('restart from saved step, isolated replay and opt-out',()=>{
  const {w,t,c}=start('light')
  t.next(w);c.save(w,'armoury')
  const other=new World()
  other.campaign(c.checkpoint)
  const resumed=Tutorial.attach(other)!
  assert.equal(resumed.id,'heavy');assert.equal(other.chapter!.gates.armoury,0)
  assert.ok(distance(other.player,route.circle)>0)
  const copy=new World()
  copy.campaign(undefined,false);copy.chapter!.practice=true
  const replay=Tutorial.attach(copy,true)!
  replay.next(copy);replay.stop(copy)
  assert.equal(preference.step,'heavy')
  configure(false)
  assert.equal(Tutorial.attach(copy),undefined)
})
test('skipping guidance still requires the real key and recovery film',()=>{
  const {w,c,t,p}=start('gear')
  t.next(w,true);t.next(w,true)
  assert.equal(t.waiting,true);assert.equal(t.targets.length,0)
  Object.assign(p,{x:1.4,z:85});tap(w,{interact:true})
  assert.equal(c.film,undefined)
  Object.assign(p,{x:4.25,z:95});tap(w,{interact:true})
  Object.assign(p,{x:1.4,z:85});tap(w,{interact:true})
  tap(w,{jump:true});tap(w,{})
  assert.equal(t.id,'light');assert.equal(t.waiting,false);assert.equal(t.targets.length,1)
})
test('no free pass on jump, sprint tap, out-of-range dodge or early parry',()=>{
  const {w,p,t}=start('sprint')
  Object.assign(p,{x:2.7,z:99.5})
  tap(w,{z:1,sprint:true});run(w,.8,{z:1})
  assert.equal(t.id,'sprint');assert.ok(p.z>99)
  for(const step of ['roll','parry'] as const){
    const trial=start(step)
    Object.assign(trial.p,{x:-2,z:84.2})
    run(trial.w,3.2)
    tap(trial.w,step==='parry'?{parry:true}:{roll:true})
    run(trial.w,2.6)
    assert.equal(trial.t.id,step)
    assert.equal(trial.p.hp,100)
  }
})
test('reload at every challenge preserves its step and never saves borrowed charge',()=>{
  for(const id of sequence.slice(0,-1)){
    const {w,t}=start(id)
    const session=new World()
    session.campaign(undefined,false)
    if(t.training)equip(session)
    session.wrath=43
    const resumed=Tutorial.attach(session)!
    assert.equal(resumed.id,id)
    resumed.stop(session)
    assert.equal(session.wrath,43)
    assert.equal(session.kills+w.kills,0)
  }
})
