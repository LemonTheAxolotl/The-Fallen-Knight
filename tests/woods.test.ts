import test from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/world.ts'
import {neutral,type Controls} from '../src/knight.ts'
import {T} from '../src/tuning.ts'
import {clear} from '../src/chapter/geometry.ts'
import {hurtSoldier} from '../src/chapter/combat.ts'
import {loadCheckpoint} from '../src/chapter/checkpoints.ts'
import {fresh,journey,replay} from '../src/woods/saves.ts'
import {Beast,beasts,type Species} from '../src/woods/enemies.ts'
import {Forest} from '../src/woods/forest.ts'
import {buy,offer} from '../src/woods/merchant.ts'
import {spot,sites,terrain} from '../src/woods/layout.ts'
import {defaultBindings,readBindings} from '../src/bindings.ts'
import {distance,angle} from '../src/motion.ts'

const memory=new Map<string,string>()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)
}})
function start(j=fresh(),practice=false){
  const w=new World();w.campaign(undefined,false)
  const f=new Forest(w,j,practice),c=w.chapter!,p=w.player
  function tick(n=1,controls:Partial<Controls>={}){
    for(let i=0;i<n;i++)w.step({...neutral(),...controls})
  }
  function place(x:number,d:number){
    Object.assign(p,spot(x,d));f.walls(w);c.refresh(w)
  }
  if(f.film)tick(1,{jump:true})
  return {w,f,c,p,tick,place}
}
test('v2 and v3 completed checkpoints unlock independently, carry currency and preserve custom bindings',()=>{
  for(const version of [2,3]){
    memory.clear()
    const key='ironhold-escape-v'+version,old=JSON.stringify({version,complete:true,key:true,cleared:[],gold:113,charge:78,stage:'rest',completed:10,club:false,equipped:true})
    memory.set(key,old)
    assert(loadCheckpoint()?.complete)
    const {w,c,p}=start(journey()!)
    assert.equal(c.gold,113);assert.equal(w.wrath,78);assert.equal(p.hp,100);assert.equal(p.potions,3)
    assert.equal(memory.get(key),old)
  }
  const {dash,...old}=defaultBindings()
  old.roll=['KeyV','Shift'];old.drag=['KeyT','']
  const restored=readBindings(old)
  assert.deepEqual(restored.roll,old.roll);assert.notEqual(restored.dash[0],'KeyV')
})
test('both roads, bridge decks, cave, and sanctuary are continuous and the boundaries hold',()=>{
  const {f,w,c,p,tick,place}=start()
  for(const e of c.party)assert.ok(clear(e,e,terrain,e.radius),e.spec.name+' '+e.z)
  const atGate=(d:number)=>f.barriers.some(b=>b.z===-d)
  for(const side of [-1,1]){
    const pts=[[0,62],[0,147],[15*side,158],[15*side,290],[0,302],[0,350],[0,545],[0,578]]
    for(let i=1;i<pts.length;i++){
      assert(clear(spot(...pts[i-1] as [number,number]),spot(...pts[i] as [number,number]),terrain,p.radius),'path '+i)
    }
  }
  assert(clear(spot(0,350),spot(35,350),terrain,p.radius))
  assert(atGate(307))
  for(const e of c.party as Beast[])if(e.camp==='fort')hurtSoldier(w,e,200,'heavy')
  tick();assert(!atGate(307));assert(f.alive(w,'den'))
  place(-22,150);tick(320,{z:-1});assert(p.z<-142)
  const other=start()
  for(const e of other.c.party as Beast[])if(e.camp==='den')hurtSoldier(other.w,e,200,'heavy')
  other.tick();assert(!other.f.barriers.some(b=>b.z===-307))
})
test('rest, merchant, loot, survivor, death and reload cannot repeat rewards',()=>{
  const {w,c,f,p,place,tick}=start(fresh(2000))
  const e=c.party[0];hurtSoldier(w,e,100,'light')
  place(-5,128);tick(1,{interact:true});const gold=c.gold
  tick(1,{interact:true});assert.equal(gold,2080);assert.equal(c.gold,gold)
  place(4,124);tick(1,{interact:true});assert(f.shop)
  assert(!buy(w,0));p.potions--;assert(buy(w,0))
  for(const i of [1,2,3,4])assert(buy(w,i))
  assert.equal(p.bonus,5);assert.equal(p.maxHP,115);assert.equal(p.maxStamina,115)
  assert.equal(offer(w,4).next,5);assert(buy(w,4));assert(!buy(w,4))
  f.shop=false;place(0,123);tick(1,{interact:true});tick(1,{jump:true});assert.equal(p.potions,5)
  place(4,335);tick(1,{interact:true});assert(f.data.claimed.includes('survivor'))
  for(const foe of c.party as Beast[])if(foe.camp==='cave')hurtSoldier(w,foe,200,'heavy')
  place(34,350);tick(1,{interact:true});assert.equal(p.maxHP,135)
  p.hp=1;w.incoming({spent:false},'sweep',c.party[1]);assert.equal(w.mode,'lost')
  const retry=start(journey()!)
  assert.equal(retry.p.maxHP,135);assert.equal(retry.w.deaths,1);assert.equal(retry.p.potions,5)
  assert.equal(retry.p.z,sites.camp.z);assert.equal(retry.c.gold,c.gold)
  assert(!retry.c.party.some(o=>o.z===-82));assert.equal(retry.p.bonus,5)
  retry.place(34,350);retry.tick(1,{interact:true});assert.equal(retry.c.gold,c.gold)
})
test('shrine requires successful dash, crosses enemies, avoids hits, respects trees, cost and cooldown',()=>{
  const {w,c,p,f,place,tick}=start()
  place(0,401);tick(1,{interact:true});assert(f.data.dash);assert(!f.data.trained)
  p.stamina=29;tick(1,{dash:true});assert(!f.dash.time)
  p.stamina=100;const e=new Beast('bandit',0,404,'fort','test');c.party=[e];c.refresh(w)
  tick(1,{dash:true});assert.equal(p.stamina,70)
  w.incoming({spent:false},'sweep',e);assert.equal(p.hp,100)
  tick(31);assert.equal(p.z,-406);assert(f.data.trained)
  tick(1,{dash:true});assert(!f.dash.time)
  c.party=[];place(-6,416);tick(960)
  tick(1,{dash:true});assert(!f.dash.time);assert.equal(p.stamina,100)
  tick(1,{roll:true});assert.equal(p.action,'roll')
})
for(const type of Object.keys(beasts) as Species[])if(type!=='king'){
  test(type+' sees, warns, attacks, lands damage, dies and pays once',()=>{
    const {w,c,p,tick}=start()
    const e=new Beast(type,0,type==='bow'||type==='shade'?70:63.67,'mob','one')
    c.party=[e];c.refresh(w)
    let mark=false,wind=false
    for(let i=0;i<900&&p.hp===100;i++){tick();wind||=e.state==='wind';mark||=!!e.mark}
    assert(wind);if(type==='shade')assert(mark)
    assert.equal(p.hp,100-beasts[type].damage)
    hurtSoldier(w,e,300,'wrath');hurtSoldier(w,e,300,'wrath')
    assert.equal(c.gold,e.spec.gold);assert.equal(e.state,'dead')
  })
}
test('king phase transitions, pack cooldown, parry, wave, three swings, burst, retry, victory and isolated practice',()=>{
  const j=fresh(20,100);j.rest='boss';j.dash=j.trained=true
  const {w,f,c,p,tick,place}=start(j)
  const e=f.king!,g=f.guardian
  place(0,562);tick();assert.equal(g.move,'sweep')
  tick(1);assert.equal(e.hp,1200)
  tick(1,{wrath:true});assert.equal(p.action,'wrath')
  tick(200);assert(!f.spent);assert.equal(w.wrath,50)
  e.set('pursue');p.set('idle');p.yaw=Math.PI
  g.wind(w,e,'sweep');e.set('active',.44);e.elapsed=.21;tick(1,{parry:true})
  assert.equal(e.state,'stagger')
  w.wrath=100;w.unleash();assert.equal(e.hp,1050);assert(f.spent)
  hurtSoldier(w,e,210,'heavy');e.set('pursue');tick()
  assert.equal(g.phase,2);assert.equal(g.move,'call');tick(180)
  assert.equal(c.remaining.length,3);assert(g.summon>0)
  hurtSoldier(w,e,480,'heavy');e.set('pursue');tick()
  assert.equal(g.phase,3);assert.equal(g.move,'wave')
  e.set('pursue');tick();assert.equal(g.combo,2)
  g.wind(w,e,'burst');e.elapsed=e.duration;tick();assert(g.broken)
  p.hp=1;w.incoming({spent:false},'slam',e);assert.equal(w.mode,'lost')
  const retry=start(journey()!)
  assert.equal(retry.c.party.filter(a=>(a as Beast).species==='king').length,1)
  assert(!retry.f.spent);assert.equal(retry.f.king!.hp,1200)
  hurtSoldier(retry.w,retry.f.king!,1200,'heavy')
  assert.equal(retry.f.film?.kind,'seal');retry.tick(1,{jump:true})
  const won=journey()!
  assert.equal(retry.w.mode,'results');assert(won.complete&&won.practiceUnlocked&&won.seal)
  assert.equal(won.gold,200)
  const sim=start(won,true);hurtSoldier(sim.w,sim.f.king!,1200,'heavy');sim.tick(1,{jump:true})
  assert.deepEqual(journey(),won);assert(!replay(won).complete)
})
test('ordinary controls can finish the guardian without forced health, states or damage',()=>{
  const j=fresh(0,100);j.rest='boss';j.dash=j.trained=true;j.claimed=['relic'];j.up={blade:4,life:4,breath:3,flasks:2}
  const {f,w,p,c,tick}=start(j)
  const phases=new Set<number>()
  tick(1,{lock:true})
  for(let i=0;i<180/T.step&&w.mode==='escape'&&!f.film;i++){
    const e=c.remaining.sort((a,b)=>distance(a,p)-distance(b,p))[0]
    const gap=distance(p,e),g=f.guardian
    phases.add(g.phase)
    const command:Partial<Controls>={yaw:angle(p,e)}
    if(p.action==='charge')command.held=!p.ready
    if(p.action==='idle'){
      if(e===f.king&&g.move==='sweep'&&e.attacking){
        if(e.state==='active'&&e.progress>.27)command.parry=true
        else if(gap>2.5)command.z=1
      }
      else if(p.hp<130&&p.potions&&['recover','stagger'].includes(f.king!.state))command.potion=true
      else if(e.state==='wind'&&e.duration-e.elapsed<.15&&!f.dash.wait&&p.stamina>=30){command.dash=true;command.z=1}
      else if(e.state==='wind'&&e.duration-e.elapsed<.15&&p.stamina>=25)command.roll=true
      else if(e.state==='wind'&&e.duration-e.elapsed<.58&&g.move!=='call')command.z=0
      else if(gap>2.5)command.z=1
      else if(w.wrath===100&&e.state==='recover'&&p.stamina>=50)command.wrath=true
      else if(p.stamina>=12){command.attack=true;command.held=p.stamina>=30}
    }
    tick(1,command)
  }
  assert.deepEqual([...phases],[1,2,3]);assert.equal(f.king!.hp,0,JSON.stringify({time:w.time,hp:p.hp,potions:p.potions,left:f.king!.hp}))
})

// Exercise movement and progression separately from enemy tactics. Resolve fights
// at close range through the shared damage function, never by moving the knight.
for(const side of [-1,1])test('continuous traversal through '+(side<0?'the fort':'the den')+' reaches boss checkpoint',()=>{
  const {w,c,f,p,tick}=start()
  function walk(x:number,d:number){
    const target=spot(x,d)
    for(let i=0;i<4500&&distance(p,target)>.33&&!f.king;i++){
      for(const e of c.remaining)if(distance(p,e)<14&&clear(p,e,c.walls))hurtSoldier(w,e,500,'wrath')
      tick(1,{z:1,sprint:true,yaw:angle(p,target)})
    }
    assert(f.king||distance(p,target)<.34,'stalled at '+p.x+' '+p.z+' toward '+x+' '+d)
  }
  walk(0,124);tick(1,{interact:true});tick(1,{jump:true});assert.equal(f.data.rest,'camp')
  walk(0,147);walk(15*side,158);walk(15*side,240);walk(15*side,290)
  walk(0,302);walk(0,329);tick(1,{interact:true});tick(1,{jump:true});assert.equal(f.data.rest,'village')
  walk(4,335);tick(1,{interact:true});assert(f.data.claimed.includes('survivor'))
  walk(0,350);walk(0,402);tick(1,{interact:true});tick(240);tick(1,{dash:true});tick(31)
  assert(f.data.trained)
  walk(0,515);tick(1,{interact:true});tick(1,{jump:true});assert.equal(f.data.rest,'last')
  walk(0,550);assert.equal(f.film?.kind,'rise');assert.equal(f.data.rest,'boss')
})
