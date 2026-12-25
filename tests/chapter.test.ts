import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/world.ts'
import { neutral, type Controls } from '../src/knight.ts'
import { T } from '../src/tuning.ts'
import { distance } from '../src/motion.ts'
import { Soldier } from '../src/chapter/soldier.ts'
import { award, collect } from '../src/chapter/loot.ts'
import { sites, rooms, ground } from '../src/chapter/layout.ts'
import { clearCheckpoint, loadCheckpoint, saveCheckpoint, type Save } from '../src/chapter/checkpoints.ts'
import { clear, travel } from '../src/chapter/geometry.ts'
import { fire, projectiles, hurtSoldier } from '../src/chapter/combat.ts'
import { objective } from '../src/chapter/objectives.ts'

function fresh(armed=false){
  const w=new World()
  w.campaign()
  w.chapter!.practice=true
  w.step({...neutral(),jump:true})
  if(armed){
    w.chapter!.equipped=true
    w.player.potions=3
  }
  return w
}
function run(w:World,t:number,control:Partial<Controls>={}){
  const input={...neutral(),...control}
  for(let i=0;i<Math.round(t/T.step);i++)w.step(input)
}

test('combat prevents resting, and skipping commits exactly one checkpoint',()=>{
  const w=fresh(true),c=w.chapter!,p=w.player
  Object.assign(p,sites.rest,{hp:22,potions:1,stamina:8})
  c.gold=123;c.key=true;w.wrath=64
  const guard=c.party[0]
  guard.set('wind')
  c.interact(w)
  assert.equal(c.rest,undefined)
  guard.set('active')
  c.interact(w)
  assert.equal(c.rest,undefined)
  guard.set('patrol')
  fire(w,guard)
  c.interact(w)
  assert.equal(c.rest,undefined)
  c.arrows=[]
  const press={...neutral(),interact:true}
  w.step(press)
  const session=c.rest
  assert.ok(session)
  w.incoming({spent:false},'sweep',guard)
  assert.equal(p.hp,22)
  run(w,1,press)
  assert.equal(c.rest,session);assert.equal(c.checkpoint?.stage,'cell')
  w.step({...neutral(),jump:true})
  assert.deepEqual([p.hp,p.stamina,p.potions,p.action],[100,100,3,'idle'])
  const saved=c.checkpoint
  assert.ok(saved)
  run(w,.25,press)
  assert.equal(c.checkpoint,saved)
  assert.equal(w.events.filter(e=>e.name==='healed').length,1)
  w.campaign(saved)
  assert.deepEqual([w.player.z,w.chapter!.gold,w.wrath,w.chapter!.equipped],[sites.rest.z,123,64,true])
})

test('the escape starts safe with nine enemies, six guards, two archers and one heavy',()=>{
  const w=fresh(),c=w.chapter!
  assert.equal(w.player.z,sites.start.z)
  assert.deepEqual(['guard','archer','heavy'].map(k=>c.party.filter(e=>e.kind===k).length),[6,2,1])
  assert.deepEqual(c.party.map(e=>e.hp),[60,60,60,60,40,60,60,40,120])
  assert.equal(ground(40),2.4)
  assert.equal(ground(20),0)
  assert.ok(rooms.every((r,i)=>!i||rooms[i-1].north===r.south))
  const x=c.party[0].x
  run(w,2)
  assert.notEqual(c.party[0].x,x)
  assert.equal(w.player.hp,100)
  assert.equal(w.wrath,0)
  assert.equal(c.gates.corridor,undefined)
  assert.equal(objective(w).name,'Prison Cell')
})

test('walls and closed gates stop players, arrows, vision, sword sweeps and Wrath',()=>{
  const w=fresh(true),c=w.chapter!,p=w.player
  const guard=new Soldier('guard',1.4,89)
  c.party=[guard,new Soldier('guard',-2,100)]
  Object.assign(p,{x:1.4,z:91})
  c.refresh(w)
  assert.equal(clear(p,guard,c.walls),false)
  fire(w,guard)
  projectiles(w,.4)
  assert.equal(w.player.hp,100)
  assert.equal(c.arrows.length,0)
  w.step({...neutral(),attack:true})
  run(w,.6)
  assert.equal(guard.hp,60)
  w.wrath=100
  w.step({...neutral(),wrath:true})
  run(w,1.5)
  assert.equal(guard.hp,60)
  travel(p,Math.PI,8,c.walls,[])
  assert.ok(p.z>=90.5)
})

test('arrows fly for a measurable time, hit once for 12, stop on a shield and can be dodged',()=>{
  for(const action of ['idle','roll','block'] as const){
    const w=fresh(true),c=w.chapter!,p=w.player
    Object.assign(p,{x:3,z:104})
    const e=new Soldier('archer',3,100)
    fire(w,e)
    for(let i=0;i<28;i++)projectiles(w,T.step)
    assert.equal(p.hp,100)
    p.set(action)
    p.elapsed=.15
    for(let i=0;i<24;i++)projectiles(w,T.step)
    assert.equal(p.hp,action==='idle'?88:100)
    assert.equal(c.arrows.length,0)
    assert.equal(w.wrath,action==='roll'?10:0)
  }
})

test('two melee slots, nonoverlapping bodies, recovery, parry and the heavy shield',()=>{
  const w=fresh(true),c=w.chapter!,p=w.player
  Object.assign(p,{x:0,z:60})
  c.party=[-1.55,0,1.55].map(x=>new Soldier('guard',x,59))
  c.refresh(w)
  let peak=0
  for(let i=0;i<300;i++){
    const all=[p,...c.remaining]
    for(const a of all)for(const b of all)if(a!==b)assert.ok(distance(a,b)>=a.radius+b.radius-.0002)
    w.step(neutral())
    peak=Math.max(peak,c.party.filter(e=>e.attacking).length)
  }
  assert.equal(peak,2)
  assert.ok(p.hp<100&&p.hp%10===0)
  const e=new Soldier('heavy',0,58)
  c.party=[e]
  hurtSoldier(w,e,20,'light')
  assert.equal(e.hp,120)
  hurtSoldier(w,e,48,'heavy')
  assert.equal(e.hp,72)
  assert.equal(e.state,'stagger')
  assert.equal(w.wrath,5)
  p.set('parry')
  w.incoming(e,'sweep',e)
  assert.equal(w.wrath,20)
  p.set('idle')
  const hp=p.hp
  w.incoming({spent:false},'sweep',e)
  assert.equal(p.hp,hp-20)
})

test('Wrath hits every visible target once and rewards are capped and paid once',()=>{
  const w=fresh(true),c=w.chapter!,p=w.player
  Object.assign(p,{x:2.6,z:100})
  c.party=[new Soldier('guard',1.6,97),new Soldier('archer',3.6,97)]
  c.party.forEach(e=>e.set('stagger',5))
  c.refresh(w)
  w.wrath=100
  w.step({...neutral(),wrath:true})
  run(w,1.6)
  assert.equal(c.remaining.length,0)
  assert.equal(c.gold,20)
  assert.equal(c.party[0].state,'dead')
  run(w,2)
  assert.equal(w.wrathImpact,undefined)
  assert.equal(c.gold,20)
  const drop=new Soldier('guard',p.x,p.z)
  c.drops=[];award(w,drop,0);collect(w,c.drops)
  assert.equal(c.drops.length,1)
  p.potions=2;collect(w,c.drops)
  assert.equal(p.potions,3)
  assert.equal(c.drops.length,0)
})

test('potion pickups add one up to capacity without healing or consuming the drop when full',()=>{
  const w=fresh(),p=w.player
  for(const [start,expected,remaining] of [[0,1,0],[1,2,0],[2,3,0],[3,3,1]]){
    const drops=[{x:p.x,z:p.z}]
    p.potions=start;p.hp=61
    const before=w.events.filter(e=>e.name==='healed').length
    collect(w,drops)
    assert.equal(p.potions,expected)
    assert.equal(p.hp,61)
    assert.equal(drops.length,remaining)
    assert.equal(w.events.filter(e=>e.name==='healed').length,before)
  }
})

test('reaching the forest saves completion and run stats across a reload',()=>{
  const data=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}})
  try{
    const save:Save={version:3,stage:'rest',gold:40,charge:12,cleared:rooms.map(r=>r.id),key:true,equipped:true,
      club:false,completed:9,complete:false,playtime:870,kills:9,deaths:2,perfect:4}
    saveCheckpoint(save)
    const loaded=loadCheckpoint()!
    assert.equal(loaded.complete,false)
    const w=new World();w.campaign(loaded,false)
    w.chapter!.practice=false
    w.kills=9;w.deaths=2;w.stats.perfect=4;w.time=900
    w.mode='won';w.player.z=sites.finish-.1
    w.step(neutral())
    assert.equal(w.mode,'results')
    const completed=loadCheckpoint()!
    assert.equal(completed.complete,true)
    assert.equal(completed.completed,10)
    assert.ok(Math.abs(completed.playtime!-900)<.02)
    assert.deepEqual([completed.kills,completed.deaths,completed.perfect],[9,2,4])
    const reloaded=new World();reloaded.campaign(completed,false)
    assert.equal(reloaded.chapter!.checkpoint?.complete,true)
    assert.ok(Math.abs(reloaded.time-900)<.02)
    assert.deepEqual([reloaded.kills,reloaded.deaths,reloaded.stats.perfect],[9,2,4])
    clearCheckpoint()
    assert.equal(loadCheckpoint(),undefined)
  }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})

test('legacy completed campaign saves keep their completion mark',()=>{
  const data=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>data.get(k)??null}})
  try{
    data.set('ironhold-escape-v2',JSON.stringify({version:2,gold:20,charge:0,key:true,cleared:[],complete:true}))
    assert.equal(loadCheckpoint()?.complete,true)
  }finally{Reflect.deleteProperty(globalThis,'localStorage')}
})

test('key, clear and rest requirements, checkpoint rollback, charge carry and the forest threshold',()=>{
  const w=fresh(),c=w.chapter!,p=w.player
  for(const e of c.party)hurtSoldier(w,e,150,'wrath')
  run(w,1)
  assert.equal(c.gold,97)
  assert.equal(c.gates.armoury,undefined)
  Object.assign(p,sites.key)
  w.step({...neutral(),interact:true})
  run(w,1)
  assert.equal(c.gates.storage,1)
  assert.equal(c.gates.armoury,undefined)
  Object.assign(p,sites.armoury)
  w.step({...neutral(),interact:true})
  w.step({...neutral(),jump:true})
  run(w,1)
  assert.equal(c.gates.armoury,1)
  assert.equal(c.gates.camp,undefined)
  Object.assign(p,sites.rest,{hp:19,potions:0,stamina:12})
  w.wrath=73
  w.step({...neutral(),interact:true})
  assert.equal(p.hp,19);assert.equal(c.rested,false)
  run(w,3)
  const {x,z}=p
  for(let i=0;i<120;i++)w.step({...neutral(),interact:true,attack:true,roll:true,z:1})
  assert.deepEqual([p.x,p.z,p.action],[x,z,'idle'])
  assert.ok(p.hp>19&&p.hp<100&&p.stamina>12&&p.stamina<100)
  assert.equal(c.rested,false);assert.equal(p.potions,0)
  run(w,3)
  assert.equal(c.rested,true);assert.equal(p.stamina,100);assert.equal(w.message,'Rest Restored')
  assert.equal(p.hp,100);assert.equal(p.potions,3)
  assert.ok(c.checkpoint)
  w.campaign(JSON.parse(JSON.stringify(c.checkpoint)))
  const save=w.chapter!
  save.practice=true
  assert.equal(save.party.length,0)
  assert.equal(save.gold,97)
  assert.equal(save.key,true)
  run(w,2.7,{z:1})
  assert.equal(w.mode,'intro')
  assert.equal(w.wrath,73)
  run(w,2)
  assert.equal(w.mode,'duel')
  w.strike(600,true,false)
  run(w,8,{z:1})
  assert.equal(w.mode,'results')
  assert.ok(w.player.z<=sites.finish)
})
