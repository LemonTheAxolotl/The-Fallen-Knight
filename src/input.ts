import { neutral } from './knight.ts'
import type { FollowCamera } from './camera.ts'
import { defaultBindings, keyboardCode, mouseCode, owner, readBindings, valid, type Action } from './bindings.ts'

import { mobileDefaults,mobileOptions,type Mode,type Graphics } from './mobileSettings.ts'
import type { TouchControls } from './touch.ts'
export const defaults={sensitivity:1,volume:.55,reduced:false,warnings:true,bindings:defaultBindings(),
  mode:'auto' as Mode,graphics:'auto' as Graphics,mobile:mobileDefaults()}
export type Options=typeof defaults
const slot='ironhold-preferences'
export function options():Options{
  try{
    const saved=JSON.parse(localStorage.getItem(slot)||'{}')
    return {...defaults,...saved,bindings:readBindings(saved.bindings),mobile:mobileOptions(saved.mobile),
      mode:['desktop','mobile'].includes(saved.mode)?saved.mode:'auto',
      graphics:['low','medium','high','auto'].includes(saved.graphics)?saved.graphics:saved.low?'low':'auto'}
  }catch{return {...defaults,bindings:defaultBindings(),mobile:mobileDefaults()}}
}
export function saveOptions(settings:Options){
  try{localStorage.setItem(slot,JSON.stringify(settings));return true}catch{return false}
}

type Capture=(code:string|null)=>void
export class Input {
  touch?:TouchControls
  private held=new Set<string>()
  private pressed=new Set<string>()
  private taps=new Map<string,number>()
  lit(code:string){return this.held.has(code)||performance.now()-(this.taps.get(code)??-1000)<165}
  private dragging=false
  private captured=false
  private sprintSuppressed=false
  private capture?:Capture
  active=false
  resting=false
  canvas:HTMLCanvasElement
  settings:Options
  constructor(canvas:HTMLCanvasElement,settings:Options,pause:()=>void,rotate:(x:number,y:number)=>void){
    this.canvas=canvas;this.settings=settings
    const press=(id:string)=>{
      if(!this.held.has(id))this.pressed.add(id)
      this.held.add(id)
      this.taps.set(id,performance.now())
    }
    const consume=(e:Event)=>{e.preventDefault();e.stopImmediatePropagation()}
    const bound=(code:string)=>owner(settings.bindings,code)
    document.addEventListener('keydown',e=>{
      const code=keyboardCode(e.code)
      if(this.capture){
        consume(e)
        if(!e.repeat)this.finish(code==='Escape'?null:valid(code)?code:'')
        return
      }
      if(!this.active)return
      if(code==='Escape'){consume(e);pause();return}
      if((e.altKey&&!bound('Alt'))||(e.ctrlKey&&!bound('Control'))||(e.metaKey&&!bound('Meta')))return
      if(!bound(code)&&!(this.resting&&code==='Space'))return
      e.preventDefault()
      if(!e.repeat)press(code)
    },true)
    document.addEventListener('keyup',e=>this.held.delete(keyboardCode(e.code)))
    // Consume the click following a captured press, even if the newly rendered
    // menu has a different control underneath the pointer.
    let capturedButton=-1
    document.addEventListener('mousedown',e=>{
      capturedButton=-1
      if(!this.capture)return
      consume(e);capturedButton=e.button
      const code=mouseCode(e.button)
      this.finish(valid(code)?code:'')
    },true)
    for(const event of ['click','auxclick','contextmenu'] as const){
      document.addEventListener(event,e=>{
        if(this.capture||((e.detail||event==='contextmenu')&&e.button===capturedButton)){
          consume(e)
          if(event==='click')capturedButton=-1
        }
      },true)
    }
    canvas.addEventListener('mousedown',e=>{
      if(!this.active||this.touch?.blocksMouse(e))return
      e.preventDefault()
      if(e.button===0&&this.down('drag'))this.dragging=true
      else press(mouseCode(e.button))
    })
    document.addEventListener('mouseup',e=>{
      if(e.button>=3&&(this.active||capturedButton===e.button))e.preventDefault()
      if(e.button===0)this.dragging=false
      this.held.delete(mouseCode(e.button))
    })
    document.addEventListener('mousemove',e=>{
      if(!this.active)return
      const direct=settings.bindings.drag.some(k=>k.startsWith('Mouse')&&this.held.has(k))
      if(this.dragging||direct||this.captured)rotate(e.movementX,e.movementY)
    })
    canvas.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})
    document.addEventListener('pointerlockchange',()=>{
      const had=this.captured
      this.captured=this.canvas===document.pointerLockElement
      if(this.captured&&!this.active)document.exitPointerLock()
      if(had&&!this.captured&&this.active)pause()
    })
    const suspend=()=>{this.finish(null);if(this.active)pause()}
    window.addEventListener('blur',suspend)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  }
  listen(cb:Capture){
    this.stop()
    this.capture=cb
  }
  private finish(code:string|null){
    const cb=this.capture
    this.capture=undefined
    cb?.(code)
  }
  clear(){this.touch?.clear();this.held.clear();this.pressed.clear();this.taps.clear();this.dragging=false;this.sprintSuppressed=false}
  activate(){
    this.capture=undefined
    this.clear();this.active=true;this.canvas.focus({preventScroll:true})
    if(this.touch?.enabled)return
    try{this.canvas.requestPointerLock?.()?.catch(()=>{})}catch{ /* Drag and keyboard remain available. */ }
  }
  stop(){
    this.active=false;this.clear()
    if(document.pointerLockElement===this.canvas)document.exitPointerLock()
  }
  get fallback(){return !this.captured}
  private down(action:Action,source=this.held){
    const [a,b]=this.settings.bindings[action]
    return source.has(a)||!!b&&source.has(b)||!!this.touch?.down(action,source===this.pressed)
  }
  read(camera:FollowCamera,locked:boolean,dt:number){
    const c=neutral()
    if(!this.active)return c
    const fresh=(id:Action)=>this.down(id,this.pressed)
    const axis=(a:Action,b:Action)=>Number(this.down(a))-Number(this.down(b))
    if(!this.resting)camera.orbit(axis('lookRight','lookLeft')*850*dt,axis('lookDown','lookUp')*560*dt,1,locked)
    c.x=axis('right','left');c.z=axis('forward','backward');c.yaw=camera.yaw
    if(!c.x&&!c.z&&this.touch){c.x=this.touch.axis.x;c.z=this.touch.axis.z}
    c.lock=fresh('lock');c.interact=fresh('interact')
    c.dash=fresh('dash')
    c.roll=fresh('roll');c.jump=fresh('jump')||(this.resting&&this.pressed.has('Space'))
    // A roll tap and a stick release may arrive between the same two ticks.
    const aim=this.touch?.rollDirection
    if(c.roll&&this.touch?.pressed.has('roll')&&aim&&(aim.x||aim.z)){
      c.x=aim.x;c.z=aim.z
    }
    c.attack=fresh('attack');c.held=this.down('attack')
    c.block=this.down('block')
    if(!this.down('sprint'))this.sprintSuppressed=false
    if(fresh('crouch')&&this.down('sprint'))this.sprintSuppressed=true
    c.sprint=this.down('sprint')&&!this.sprintSuppressed
    c.potion=fresh('potion');c.parry=fresh('parry')
    c.wrath=fresh('wrath');c.crouch=fresh('crouch')
    this.pressed.clear()
    this.touch?.pressed.clear()
    return c
  }
}
