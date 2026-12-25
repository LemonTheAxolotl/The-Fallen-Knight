import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {defaultBindings,ids,slots,owner,propose,readBindings,warning,type Action} from '../src/bindings.ts'
import {Input,defaults,options,saveOptions} from '../src/input.ts'
import {FollowCamera} from '../src/camera.ts'
import {neutral} from '../src/knight.ts'

function setup(t:TestContext){
  const doc=new EventTarget(),win=new EventTarget(),canvas=Object.assign(new EventTarget(),{focus(){}})
  Object.assign(globalThis,{window:win,document:doc})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'document')})
  const prefs={...defaults,bindings:defaultBindings()}
  const cam=new FollowCamera()
  let dx=0,dy=0
  const rotate=(x:number,y:number)=>{dx+=x;dy+=y}
  cam.orbit=rotate
  const input=new Input(canvas as unknown as HTMLCanvasElement,prefs,()=>input.stop(),rotate)
  const event=(target:EventTarget,type:string,fields:object)=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),fields))
  const emit=(code:string,down=true)=>{
    const button=Number(code.slice(5))
    if(code.startsWith('Mouse'))event(down&&input.active?canvas:doc,down?'mousedown':'mouseup',{button})
    else event(doc,down?'keydown':'keyup',{code:code==='Shift'?'ShiftLeft':code})
  }
  const read=()=>input.read(cam,false,1/120)
  function check(id:Action,code:string){
    input.clear()
    dx=dy=0
    emit(code)
    if(id==='drag'){
      if(!code.startsWith('Mouse'))emit('Mouse0')
      event(doc,'mousemove',{movementX:4,movementY:5})
    }
    const result=read(),again=read(),expected=neutral()
    switch(id){
      case 'forward':expected.z=1;break
      case 'backward':expected.z=-1;break
      case 'left':expected.x=-1;break
      case 'right':expected.x=1;break
      case 'lookLeft':assert.ok(dx<0);break
      case 'lookRight':assert.ok(dx>0);break
      case 'lookUp':assert.ok(dy<0);break
      case 'lookDown':assert.ok(dy>0);break
      case 'drag':assert.deepEqual([dx,dy],[4,5]);break
      case 'attack':expected.attack=expected.held=true;break
      default:expected[id]=true
    }
    assert.deepEqual(result,expected,id+' on '+code)
    if(id==='attack')expected.attack=false
    else if(['jump','lock','interact','potion','parry','roll','crouch','wrath','dash'].includes(id))Object.assign(expected,neutral())
    assert.deepEqual(again,expected,'held '+id)
    emit(code,false)
    if(id==='drag')emit('Mouse0',false)
    assert.deepEqual(read(),neutral(),'released '+id)
  }
  input.activate()
  return {input,prefs,check,read,emit,win}
}

test('all default primary and secondary bindings drive their intended actions',t=>{
  const {prefs,check}=setup(t)
  for(const id of ids)for(const code of prefs.bindings[id])if(code)check(id,code)
})
test('all actions work from either slot with keyboard and mouse and apply live',t=>{
  const {check,prefs}=setup(t)
  for(const id of ids)for(const slot of slots)for(const code of ['KeyB','Mouse3']){
    prefs.bindings=propose(defaultBindings(),{id,slot},code).next
    check(id,code)
  }
})
test('capture suppresses movement, buttons and repeated gameplay, cancels on Escape and blur',t=>{
  const {emit,input,win,read}=setup(t)
  const captured:(string|null)[]=[]
  for(const [key,result] of [['Escape',null],['KeyW','KeyW'],['Mouse1','Mouse1'],['Shift','Shift']] as const){
    input.activate();emit('KeyD')
    input.listen(k=>captured.push(k))
    emit(key)
    assert.equal(captured.at(-1),result)
    assert.equal(input.active,false)
    assert.deepEqual(read(),neutral())
  }
  input.listen(k=>captured.push(k));win.dispatchEvent(new Event('blur'))
  assert.equal(captured.length,5)
  assert.equal(captured.at(-1),null)
  input.activate();assert.deepEqual(read(),neutral())
})
test('conflicts are reversible and leave a unique usable primary on every action',()=>{
  const before=defaultBindings()
  for(const id of ids)for(const slot of slots)for(const code of Object.values(before).flat().filter(Boolean)){
    const other=owner(before,code)!
    const {next,conflict}=propose(before,{id,slot},code)
    if(id!==other.id)assert.ok(conflict)
    assert.ok(next[id].includes(code))
    assert.deepEqual(readBindings(next),next)
    const keys=Object.values(next).flat().filter(Boolean)
    assert.equal(keys.length,new Set(keys).size)
    assert.ok(ids.every(action=>next[action][0]))
  }
  assert.deepEqual(before,defaultBindings())
  for(const code of ['F5','Control','Alt','Meta','Tab','Mouse3'])assert.ok(warning(code))
})
test('a saved swap survives reload, damaged bindings fall back safely and preferences stay separate',t=>{
  const files=new Map<string,string>()
  Object.assign(globalThis,{localStorage:{setItem:(k:string,v:string)=>files.set(k,v),getItem:(k:string)=>files.get(k)}})
  t.after(()=>{Reflect.deleteProperty(globalThis,'localStorage')})
  const settings=options()
  settings.volume=.27
  settings.bindings=propose(settings.bindings,{id:'jump',slot:0},'Mouse0').next
  assert.ok(saveOptions(settings))
  assert.deepEqual(options(),settings)
  settings.bindings.crouch[0]='Mouse0'
  saveOptions(settings)
  assert.deepEqual(options().bindings,defaultBindings())
  assert.equal(options().volume,.27)
  assert.equal(files.size,1)
})
