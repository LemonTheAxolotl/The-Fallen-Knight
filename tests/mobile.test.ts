import test from 'node:test'
import assert from 'node:assert/strict'
import {movement,mobileOptions} from '../src/mobileSettings.ts'
import {AutoQuality} from '../src/quality.ts'
import {placement,ids,arrange} from '../src/touchArt.ts'
import {neutral} from '../src/knight.ts'
import {World} from '../src/world.ts'
import {T} from '../src/tuning.ts'

test('radial dead zone, proportional walking, and normalized stick direction',()=>{
  assert.deepEqual(movement(10,4,100),{x:0,z:0})
  const {x,z}=movement(150,-200,100)
  assert.ok(Math.abs(x-.6)<1e-8&&Math.abs(z-.8)<1e-8)
  const travel=(x:number,z:number,roll=false)=>{
    const w=new World()
    for(let i=0;i<120;i++)w.step({...neutral(),x,z,roll:roll&&i===0})
    return Math.hypot(w.player.x,w.player.z-7)
  }
  const half=movement(0,-57,100)
  assert.ok(Math.abs(travel(0,half.z)-T.knight.walk*.5)<1e-6)
  assert.ok(Math.abs(travel(0,half.z,true)-(T.roll.distance+T.knight.walk*half.z*(1-T.roll.duration-T.step)))<.01)
  assert.ok(Math.abs(travel(1,1)-T.knight.walk)<1e-6)
})
test('defaults fit landscape phones, safe insets and tablets without button intersections',()=>{
  for(const [w,h] of [[568,320],[740,340],[844,390],[1024,768],[1366,1024]]){
    const u=Math.min(69,w/13.6,h/7.1)
    const circles=ids.map(id=>placement(id,u,w,h))
    for(const [i,a] of circles.entries()){
      assert.ok(a.x>=a.d/2&&a.x<=w-a.d/2&&a.y>=a.d/2&&a.y<=h-a.d/2)
      for(const b of circles.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=(a.d+b.d)/2)
    }
  }
})
test('touch preferences keep normalized positions and tolerate stale values',()=>{
  const opts=mobileOptions({left:true,size:1000,opacity:0,positions:{stick:[.28,.64],jump:[-1,2]}})
  assert.equal(opts.size,125);assert.equal(opts.opacity,30)
  assert.deepEqual(opts.positions.jump,[0,1])
  assert.deepEqual(mobileOptions(JSON.parse(JSON.stringify(opts))),opts)
})
test('resizing a custom phone layout to a tablet keeps every control reachable',()=>{
  const m=mobileOptions({positions:{attack:[.12,.71],lock:[.12,.71]},size:125,stick:125})
  for(const [w,h] of [[1024,768],[568,320],[854,357]]){
    const result=arrange(w,h,m)
    for(const [id,a] of result){
      assert.ok(a.x>=a.d/2&&a.x<=w-a.d/2&&a.y>=a.d/2&&a.y<=h-a.d/2)
      for(const [key,b] of result){
        if(id===key||id==='skip'||key==='skip')continue
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=(a.d+b.d)/2+2)
      }
    }
  }
  assert.deepEqual(m.positions.attack,[.12,.71])
})
test('automatic quality ignores suspension, steps down on sustained load and recovers slowly',()=>{
  const a=new AutoQuality()
  assert.equal(a.sample(10,'high'),'high')
  let q:'high'|'medium'|'low'='high'
  for(let i=0;i<64;i++)q=a.sample(.05,q)
  assert.equal(q,'medium')
  for(let i=0;i<920;i++)q=a.sample(1/60,q)
  assert.equal(q,'high')
})
