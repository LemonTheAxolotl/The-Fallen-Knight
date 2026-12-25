import type { Input } from './input.ts'
import type { Action } from './bindings.ts'
import type { World } from './world.ts'
import { T } from './tuning.ts'
import { clamp } from './motion.ts'
import { movement,touchDevice,type Positions } from './mobileSettings.ts'
import { symbols,ids,emblem,arrange,finger,type Button } from './touchArt.ts'
import {dash} from './woods/abilities.ts'
import './touch.css'

type Pointer={key:Button|'camera';x:number;y:number;r:number}
const actions:Partial<Record<Button,Action>>={skip:'jump'}
export class TouchControls {
  private root=document.getElementById('touch')!
  private rotateNotice=document.getElementById('rotate')!
  private buttons={} as Record<Button,HTMLButtonElement>
  private pointer=new Map<number,Pointer>()
  private knob=document.createElement('i')
  private hand=document.createElement('div')
  private swipe=document.createElement('div')
  private teaching=''
  private auto=touchDevice()
  private sprint=false
  private input:Input
  private draft?:Positions
  private turned=false
  private cancelAttack:()=>void
  private lastTouch=0
  enabled=false
  portrait=false
  axis={x:0,z:0}
  rollDirection?:{x:number;z:number}
  pressed=new Set<Action>()
  get editing(){return !!this.draft}
  get mobile(){return this.input.settings.mobile}
  constructor(input:Input,rotate:(x:number,y:number)=>void,pause:()=>void,cancelAttack:()=>void,save:()=>void){
    this.input=input
    this.cancelAttack=cancelAttack
    input.touch=this
    const root=this.root
    for(const id of ids){
      const el=document.createElement('button')
      el.dataset.touch=id;el.tabIndex=-1;el.type='button'
      el.setAttribute('aria-label',symbols[id][0]);el.innerHTML=emblem(id)
      root.append(el);this.buttons[id]=el
    }
    this.buttons.stick.append(this.knob)
    this.hand.id='finger';this.hand.hidden=true;this.hand.innerHTML=finger;root.append(this.hand)
    this.swipe.id='swipe';this.swipe.hidden=true;this.swipe.innerHTML=finger;root.append(this.swipe)
    const tools=document.createElement('div')
    tools.id='layoutTools'
    tools.innerHTML='<span>Drag controls</span><button>Cancel</button><button>Save</button>'
    root.append(tools)
    const [cancel,apply]=tools.querySelectorAll('button')
    cancel.onclick=()=>this.endEdit()
    apply.onclick=()=>{if(this.draft){this.mobile.positions=this.draft;save()};this.endEdit()}
    document.addEventListener('keydown',ev=>{
      if(this.editing&&ev.key==='Escape'){ev.stopImmediatePropagation();this.endEdit()}
    },true)
    window.addEventListener('resize',()=>{this.clear();this.layout()})
    window.addEventListener('pointerdown',ev=>{
      if(this.editing||input.settings.mode!=='auto'||this.pointer.size)return
      const touch=ev.pointerType!=='mouse'
      if(this.auto===touch)return
      this.auto=touch
      this.configure()
    },true)
    const start=(ev:PointerEvent)=>{
      if(!this.editing&&(!input.active||!this.enabled))return
      const target=ev.target as HTMLElement
      if(tools.contains(target)||ev.button!==0)return
      const el=target.closest<HTMLButtonElement>('[data-touch]')
      const key=(el?.dataset.touch??'camera') as Pointer['key']
      if(this.portrait&&key!=='pause'&&!this.editing)return
      if(!el&&target!==input.canvas)return
      if(this.editing&&!el)return
      if(ev.pointerType!=='mouse')this.lastTouch=performance.now()
      ev.preventDefault()
      if(key==='camera'&&(this.mobile.left?ev.clientX>innerWidth*.58:ev.clientX<innerWidth*.42))return
      if([...this.pointer.values()].some(p=>p.key===key))return
      const rect=el?.getBoundingClientRect()
      const point={key,x:ev.clientX,y:ev.clientY,r:0}
      this.pointer.set(ev.pointerId,point)
      try{(el??input.canvas).setPointerCapture(ev.pointerId)}catch{}
      if(this.editing&&el&&rect){
        point.x-=rect.left+rect.width/2;point.y-=rect.top+rect.height/2
        tools.firstElementChild!.textContent=symbols[key as Button][0]
        return
      }
      if(key==='camera')return
      el!.classList.add('held')
      if(key==='stick'&&rect){
        point.x=rect.left+rect.width/2;point.y=rect.top+rect.height/2;point.r=rect.width*.39
        this.moveStick(point,ev)
      }else if(key==='pause')pause()
      else if(key==='sprint')this.sprint=!this.sprint
      else{
        if(key==='crouch')this.sprint=false
        if(key==='roll')this.rollDirection=this.axis
        this.pressed.add(actions[key]??key as Action)
      }
    }
    input.canvas.addEventListener('pointerdown',start)
    root.addEventListener('pointerdown',start)
    window.addEventListener('pointermove',ev=>{
      const p=this.pointer.get(ev.pointerId)
      if(!p)return
      ev.preventDefault()
      const {key}=p
      if(this.draft&&key!=='camera'){
        const box=root.getBoundingClientRect()
        const x=(ev.clientX-p.x-box.left)/box.width,y=(ev.clientY-p.y-box.top)/box.height
        this.draft[key]=[clamp(this.mobile.left?1-x:x),clamp(y)]
        this.layout()
      }else if(key==='stick')this.moveStick(p,ev)
      else if(key==='camera'){
        const dx=ev.clientX-p.x,dy=ev.clientY-p.y
        const gain=this.mobile.sensitivity/100*clamp(1150/innerWidth,1,2.4)
        rotate(dx*gain,dy*gain)
        if(Math.abs(dx)+Math.abs(dy)>2)this.turned=true
        p.x=ev.clientX;p.y=ev.clientY
      }else{
        const r=this.buttons[key].getBoundingClientRect()
        if(Math.hypot(ev.clientX-r.left-r.width/2,ev.clientY-r.top-r.height/2)>r.width*.68)
          this.release(ev.pointerId,true)
      }
    },{passive:false})
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)
      window.addEventListener(name,ev=>this.release(ev.pointerId,name!=='pointerup'))
    const prevent=(ev:Event)=>{if(input.active||this.editing)ev.preventDefault()}
    for(const name of ['contextmenu','gesturestart','gesturechange','selectstart','touchmove'])
      document.addEventListener(name,prevent,{passive:false})
    this.configure()
  }
  blocksMouse(ev:MouseEvent){
    return this.enabled||performance.now()-this.lastTouch<450&&!!(ev as MouseEvent&{sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents
  }
  private moveStick(p:Pointer,ev:PointerEvent){
    this.axis=movement(ev.clientX-p.x,ev.clientY-p.y,p.r)
    this.knob.style.transform='translate('+this.axis.x*p.r*.81+'px,'+(-this.axis.z*p.r*.81)+'px)'
  }
  private release(id:number,cancel:boolean){
    const p=this.pointer.get(id)
    if(!p)return
    this.pointer.delete(id)
    if(p.key==='camera')return
    this.buttons[p.key].classList.remove('held')
    if(p.key==='stick'){this.axis={x:0,z:0};this.knob.style.transform=''}
    if(cancel&&!this.editing){
      if(p.key==='attack')this.cancelAttack()
      this.pressed.delete(actions[p.key]??p.key as Action)
    }
  }
  down(action:Action,fresh:boolean){
    if(!this.enabled||this.editing)return false
    if(fresh)return this.pressed.has(action)
    if(action==='sprint')return this.sprint
    return (action==='attack'||action==='block')&&this.buttons[action].classList.contains('held')
  }
  clear(){
    for(const id of this.pointer.keys())this.release(id,true)
    this.pressed.clear();this.sprint=false;this.rollDirection=undefined
  }
  configure(){
    const mode=this.input.settings.mode
    const on=mode==='auto'?this.auto:mode==='mobile'
    if(on!==this.enabled)this.clear()
    this.enabled=on
    document.documentElement.classList.toggle('mobile',on)
    document.documentElement.classList.toggle('leftHand',this.mobile.left)
    this.layout()
  }
  edit(){
    this.draft=structuredClone(this.mobile.positions)
    this.root.classList.add('editing')
    this.root.hidden=false
    this.guide()
    this.swipe.hidden=true
    for(const id of ids){
      const b=this.buttons[id];b.hidden=id==='skip'
      b.className='';b.style.removeProperty('--cool')
    }
    this.layout()
  }
  private endEdit(){
    this.clear();this.draft=undefined
    this.root.classList.remove('editing')
    this.root.hidden=!this.enabled
    this.layout()
  }
  private layout(){
    const m=this.mobile,root=this.root
    this.portrait=this.enabled&&innerHeight>innerWidth
    this.rotateNotice.hidden=!this.portrait&&!this.editing||innerWidth>=innerHeight
    root.hidden=!this.editing&&!this.enabled
    if(root.hidden)return
    const w=root.clientWidth,h=root.clientHeight
    if(!w||!h)return
    root.style.setProperty('--alpha',String(m.opacity/100))
    for(const [id,{x,y,d}] of arrange(w,h,m,this.draft)){
      const el=this.buttons[id]
      el.style.width=el.style.height=d+'px'
      el.style.left=(m.left?w-x:x)+'px'
      el.style.top=y+'px'
    }
  }
  private guide(id?:Button,hold=false){
    const next=(id??'')+(hold?'hold':'')
    if(this.teaching===next)return
    this.teaching=next
    this.root.querySelector('.teach')?.classList.remove('teach')
    this.hand.hidden=!id
    if(!id)return
    const el=this.buttons[id]
    el.classList.add('teach')
    this.hand.className=id==='stick'?'drag':hold?'hold':'tap'
    el.append(this.hand)
  }
  draw(w:World){
    if(this.editing||!this.enabled)return
    const c=w.chapter,p=w.player,bare=c?.equipped===false,film=!!(c?.film||c?.woods?.film)
    const echo=c?.echo,id=echo?.id
    const buttons=this.buttons
    for(const k of ids){
      const btn=buttons[k]
      const hidden=k==='pause'?false:film?k!=='skip':k==='skip'||(bare&&['wrath','potion','block'].includes(k))||
        (k==='dash'&&!c?.woods?.data.dash)||(k==='crouch'&&!bare)||(k==='interact'&&!(c?.woods?c.woods.near(w):c?c.nearby(w):w.nearby))||
        (k==='potion'&&!!echo?.training)||(k==='wrath'&&!!echo?.training&&id!=='wrath')
      if(btn.hidden!==hidden)btn.hidden=hidden
      if(hidden)continue
      const on=k==='sprint'?this.sprint:k==='lock'?w.locked:k==='crouch'?c?.crouching:false
      const ready=k==='wrath'?w.wrath===T.wrath.max&&!w.wrathImpact&&p.stamina>=T.wrath.cost:
        k==='dash'?!c?.woods?.dash.wait&&p.stamina>=dash.cost:k==='potion'?p.hp<p.maxHP&&p.potions>0:k==='attack'?p.ready:k==='interact'
      btn.classList.toggle('on',!!on)
      btn.classList.toggle('ready',ready)
      const busy=k==='roll'?p.action==='roll':k==='jump'?p.action==='jump':k==='parry'?p.action==='parry'||p.action==='kick':
        k==='attack'?['light','heavy','rising'].includes(p.action):k==='wrath'?p.action==='wrath'||p.action==='wrathRecovery':k==='potion'&&p.action==='drink'
      const cool=k==='dash'?(c?.woods?.dash.wait??0)/dash.cooldown:busy?1-p.progress:k==='wrath'?1-w.wrath/T.wrath.max:0
      const value=Math.round(360*cool)+'deg'
      if(btn.style.getPropertyValue('--cool')!==value)btn.style.setProperty('--cool',value)
    }
    if(film)this.turned=false
    if(c?.woods?.data.dash&&!c.woods.data.trained&&!film&&Math.abs(p.z+402)<9){this.guide('dash');return}
    this.swipe.hidden=film||this.turned||id!=='move'
    if(film||!echo||echo.waiting||echo.detected||echo.spar?.demo||id==='salute'){this.guide();return}
    const guard=echo.spar?.guard
    if(guard&&!(guard.state==='wind'&&guard.progress>(id==='roll'?.87:.98)||guard.state==='active'&&!guard.spent)){
      this.guide();return
    }
    const target=id==='move'||id==='follow'?'stick':id==='light'||id==='heavy'?'attack':
      id==='hide'&&c!.crouching?'stick':id==='hide'?'crouch':
      id==='gear'?(buttons.interact.hidden?'stick':'interact'):id as Button
    this.guide(target,id==='heavy'||id==='block')
  }
}
