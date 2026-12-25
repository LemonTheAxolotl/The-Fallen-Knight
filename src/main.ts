import * as THREE from 'three'
import { Actor } from './actors.ts'
import { jumpLift } from './poses.ts'
import { Arena } from './arena.ts'
import { reflectSky } from './reflections.ts'
import { Mist } from './mist.ts'
import { FollowCamera } from './camera.ts'
import { Effects } from './effects.ts'
import { Input, options } from './input.ts'
import { Interface } from './interface.ts'
import { Sound } from './sound.ts'
import { T } from './tuning.ts'
import { FixedClock, World } from './world.ts'
import { direct } from './chapter/direction.ts'
import { ground } from './chapter/layout.ts'
import { clearCheckpoint, loadCheckpoint } from './chapter/checkpoints.ts'
import { ChapterView } from './chapter/view.ts'
import { RestView } from './chapter/restView.ts'
import { ForestView } from './woods/view.ts'
import { Forest } from './woods/forest.ts'
import { journey,replay } from './woods/saves.ts'
import { buy } from './woods/merchant.ts'
import { developer } from './chapter/developer.ts'
import { Tutorial, preference } from './chapter/tutorial.ts'
import { EchoView } from './chapter/echoView.ts'
import { TouchControls } from './touch.ts'
import { touchDevice, type Quality } from './mobileSettings.ts'
import { initialQuality, budgets, AutoQuality } from './quality.ts'

const canvas=document.getElementById('scene') as HTMLCanvasElement
const loading=document.getElementById('loading')!
function unavailable(){
  loading.hidden=false
  loading.textContent='3D rendering is unavailable. Enable hardware acceleration and WebGL 2 in your browser, then reload The Fallen Knight.'
}
function run(renderer:THREE.WebGLRenderer){
  const settings=options()
  const mobileHardware=touchDevice()
  let quality=initialQuality(settings.graphics,mobileHardware)
  let selected=settings.graphics
  let auto=new AutoQuality()
  const scene=new THREE.Scene()
  reflectSky(scene,renderer,quality==='low')
  const arena=new Arena(scene,quality==='low')
  const grove=new ForestView(scene)
  const chapter=new ChapterView(scene)
  const hearth=new RestView(scene)
  const echo=new EchoView(scene,arena)
  const mist=new Mist(scene)
  const player=new Actor(false), enemy=new Actor(true)
  const camera=new FollowCamera()
  const fx=new Effects(scene)
  const sound=new Sound()
  const clock=new FixedClock()
  let w=new World()
  let suspended:World|undefined
  let replayHome:'title'|'pause'='title'
  let titleTime=0, last=performance.now()
  let stepDistance=0,bossDistance=0
  let sprinting=false
  const reticle=document.getElementById('reticle')!
  const lockPoint=new THREE.Vector3()
  const input=new Input(canvas,settings,pause,(x,y)=>{if(!w.chapter?.rest)camera.orbit(x,y,settings.sensitivity,w.locked)})
  const touch=new TouchControls(input,(x,y)=>{if(!w.chapter?.rest)camera.orbit(x,y,1,w.locked)},pause,()=>{
    if(w.player.action==='charge')w.player.set('idle')
  },()=>ui.save())
  const ui=new Interface(input,choose,configure)
  scene.add(player.root,enemy.root)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=THREE.PCFShadowMap
  function resize(){
    const width=window.innerWidth,height=Math.max(1,window.innerHeight)
    const budget=budgets[quality],pixels=Math.sqrt(budget.pixels/(width*height))
    renderer.setPixelRatio(Math.min(devicePixelRatio,budget.ratio,pixels))
    renderer.setSize(width,height,false)
    camera.view.aspect=width/height
    camera.view.updateProjectionMatrix()
  }
  let lastQuality:Quality|undefined
  function configure(){
    sound.setVolume(settings.volume)
    touch.configure()
    if(selected!==settings.graphics){
      selected=settings.graphics;quality=initialQuality(selected,mobileHardware);auto=new AutoQuality()
    }
    if(lastQuality!==quality){
      const budget=budgets[quality]
      arena.setQuality(budget.shadow,budget.rain)
      mist.setLow(quality!=='high');fx.low=quality==='low'
      chapter.range=budget.range;chapter.scenery=budget.scenery
      lastQuality=quality;resize()
    }
  }
  configure()
  window.addEventListener('resize',resize)
  canvas.addEventListener('webglcontextlost',()=>{pause();unavailable()})
  function pause(){
    if(ui.screen!=='play')return
    if(!w.chapter?.rest)w.chapter?.woods?.save(w)
    if(w.player.action==='charge'||w.player.action==='block')w.player.set('idle')
    w.player.queued=false
    input.stop();sound.pause();ui.show('pause',w)
    clock.bank=0
  }
  function restart(){
    input.resting=!!w.chapter?.rest
    sound.reset();input.clear();fx.reset();arena.reset();camera.reset(w);clock.bank=0
    stepDistance=0;bossDistance=0;sprinting=false
  }
  function choose(action:string){
    if(action==='skip-parry'){
      const t=w.chapter?.echo
      if(ui.screen==='play'&&t?.spar?.canSkip)t.next(w,true)
      return
    }
    const priorForest=w.chapter?.woods
    if(action.startsWith('buy')&&priorForest?.shop){
      if(buy(w,Number(action.slice(3))))sound.play('click')
      ui.show('shop',w);return
    }
    if(action==='leave-shop'&&priorForest){priorForest.shop=false;action='resume'}
    if(action==='toggle-echo'){
      if(!preference.enabled){
        w.chapter?.echo?.stop(w)
        if(suspended)suspended.chapter?.echo?.stop(suspended)
        if(suspended)finishReplay()
        else if(ui.home==='pause')ui.show('pause',w)
      }
      return
    }
    if(action==='skip-challenge'||action==='skip-tutorial'){
      const t=w.chapter?.echo
      if(action==='skip-challenge')t?.next(w,true)
      else t?.stop(w)
      if(suspended&&!w.chapter?.echo){finishReplay();return}
      action='resume'
    }
    if(action==='play'&&loadCheckpoint()){ui.show('confirm');return}
    if(action==='confirm-play'){clearCheckpoint();action='play'}
    if(action==='cancel-play'){ui.show('title');return}
    if(action==='title'){
      suspended=undefined
      sound.pause(); w=new World();restart();ui.show('title');return
    }
    sound.start()
    if(action==='replay-echo'){
      if(!suspended)replayHome=ui.home==='title'?'title':'pause'
      suspended??=w
      w=new World();w.campaign(undefined,false);w.chapter!.practice=true
      Tutorial.attach(w,true);restart();action='resume'
    }
    if(action!=='resume'){
      const checkpoint=w.chapter?.checkpoint
      const testing=w.chapter?.practice
      w=new World()
      if(['woods','king','forest-retry'].includes(action)){
        const retry=action==='forest-retry'
        let j=retry?priorForest?.data:journey()
        if(!j){ui.show('title');return}
        const practice=action==='king'||(retry&&!!priorForest?.practice)
        if(practice)j={...j,seconds:0,deaths:0,kills:0,perfect:0,earned:0,dash:true,trained:true}
        else if(j.complete)j=replay(j)
        w.campaign(undefined,false)
        new Forest(w,j,practice)
      }
      if(action==='retry') w.start()
      if(action==='play'||action==='continue'||action==='respawn')
        w.campaign(action==='continue'?loadCheckpoint():action==='respawn'?checkpoint:undefined)
      if(action==='respawn'&&testing&&w.chapter)w.chapter.practice=true
      if(w.chapter&&!w.chapter.woods)Tutorial.attach(w,!!suspended)
      restart()
    }
    ui.show('play');input.activate();last=performance.now()
  }
  function finishReplay(){
    w=suspended!;suspended=undefined
    input.stop();restart();sound.pause()
    ui.show(replayHome,w)
  }
  function tick(dt:number){
    const wasRest=w.chapter?.rest
    const c=input.read(camera,w.locked,dt)
    const old=w.mode
    const prior=w.chapter?.film??w.chapter?.woods?.film
    w.step(c,dt)
    camera.orbitInput=0
    const rest=w.chapter?.rest
    if(wasRest||rest){
      if(wasRest!==rest){
        input.resting=!!rest
        input.clear();sprinting=false;stepDistance=0;sound.reset()
      }
      camera.update(w,dt,true)
      for(const cue of w.events)sound.play(cue.name)
      w.events.length=0
      return
    }
    const next=w.chapter?.film??w.chapter?.woods?.film
    if(w.chapter?.woods?.shop){
      input.stop();sound.pause();ui.show('shop',w);return
    }
    if(prior!==next){
      input.clear();camera.reset(w);sound.reset();fx.reset()
      w.events.length=0
    }
    if(prior||next){
      for(const cue of w.events)sound.play(cue.name)
      w.events.length=0;return
    }
    if(old==='practice'&&w.mode==='intro')restart()
    const p=w.player,b=w.boss
    sprinting=c.sprint&&!p.winded
    if(['idle','block','charge'].includes(p.action)){
      stepDistance+=Math.hypot(p.vx,p.vz)*dt
      if(stepDistance>1.54){if(!w.chapter?.crouching)sound.play('step');stepDistance=0}
    }
    if(w.fighting && (b.state==='circle'||b.state==='approach')){
      bossDistance+=Math.hypot(b.vx,b.vz)*dt
      if(bossDistance>1.63){sound.play('bossStep');bossDistance=0}
    }
    camera.update(w,dt,settings.reduced)
    for(const cue of w.events){
      const n=cue.name
      sound.play(n)
      if(n==='land'){camera.kick(.052);fx.land(cue,p.yaw);stepDistance=0}
      if(n==='wrathImpact'){camera.kick(.16);fx.burst(cue)}
      if(n==='bell'||n==='perfect')arena.ring()
      if((n==='hit'||n==='crush')&&w.mode==='practice')arena.hitDummy()
      if(['perfect','hit','crush','block','break','parry','ground','wave','hurt','plate','healed'].includes(n)){
        fx.burst(cue)
        camera.kick(n==='hit'||n==='block'?.036:n==='wave'||n==='crush'?.118:.074)
      }
    }
    w.events.length=0
  }
  function draw(dt:number,title:boolean){
    const p=w.player,b=w.boss
    const film=w.chapter?.film
    const woods=w.chapter?.woods
    grove.switchScene(!!woods)
    const shot=film?direct(film,camera.view,settings.reduced):undefined
    const rest=w.chapter?.rest
    const time=title?titleTime:film?.time??woods?.film?.time??w.time+(rest?.time??0)
    const costume=w.chapter?.equipped===false?{club:w.chapter.club,crouch:w.chapter.crouching,scene:film?.kind,time}:undefined
    arena.update(dt,!title && w.mode==='practice',w.mode==='won'||w.mode==='results',
      w.chapter&&!w.chapter.bossStarted?p.z:undefined)
    mist.advance(dt)
    if(title) camera.title(titleTime)
    player.elevation=w.chapter?ground(p.z):0
    player.root.position.set(p.x,(p.action==='jump'?jumpLift(p.progress):p.y)+player.elevation,p.z)
    player.root.rotation.y=p.yaw+(title?-.21:0)
    if(shot){player.root.position.set(shot.x,0,shot.z);player.root.rotation.y=Math.PI}
    player.pose({time,dt,action:p.action,t:p.progress,sprinting,costume,restTime:rest?.time,
      ...(shot?{moveX:0,moveZ:shot.speed}:woods?.film?.kind==='road'?{moveX:0,moveZ:time<12?.95:0}:p.localVelocity()),rollYaw:p.rollDir-p.yaw,
      phase:1,gold:p.buff>0||p.ready||p.action==='wrath'||(p.action==='wrathRecovery'&&p.progress<.5),hit:p.hit})
    enemy.root.visible=!woods&&!title&&w.mode!=='practice'&&(!w.chapter||w.chapter.bossStarted||p.z<27)
    if(enemy.root.visible){
      enemy.root.position.set(b.x,b.y,b.z);enemy.root.rotation.y=b.yaw
      enemy.pose({time,dt,...b.pose,...b.localVelocity(),rollYaw:0,phase:b.phase,gold:false,hit:b.hit})
    }
    fx.draw(w,player,enemy,dt)
    chapter.draw(w,dt,camera.view,camera.yaw,settings.warnings)
    echo.draw(w,dt,camera.view,input)
    grove.draw(w,dt,camera.view,player,quality,settings.warnings)
    hearth.draw(w)
    renderer.render(scene,camera.view)
    if(ui.screen==='play'){
      touch.draw(w)
      ui.cinema(film??woods?.film,!!rest)
      if(film||woods?.film)return
      ui.hud(w,input.fallback,dt)
      const target=w.target
      lockPoint.set(target.x,target===b?1.82:ground(target.z)+1.24,target.z).project(camera.view)
      reticle.hidden=!w.locked || lockPoint.z>=1 || lockPoint.z<0
      reticle.style.left=(lockPoint.x*.5+.5)*100+'%'
      reticle.style.top=(.5-lockPoint.y*.5)*100+'%'
      if((w.mode==='lost'&&w.endTime>.82)||w.mode==='results'){
        input.stop();ui.show(w.mode,w)
      }
    }
  }
  // A development-only, read-only observation hook for browser regression tests.
  if(import.meta.env.DEV&&new URLSearchParams(location.search).has('dev'))
    developer(()=>w,()=>{restart();ui.show('play');input.activate()})
  if(import.meta.env.DEV && location.search.includes('inspect')){
    Object.assign(window,{observeDuel:()=>structuredClone({world:w,yaw:camera.yaw,screen:ui.screen})})
  }
  function frame(now:number){
    const real=Math.max(0,(now-last)/1000)
    const dt=Math.min(T.catchUp,real)
    last=now
    if(ui.screen==='play'&&touch.portrait){
      touch.draw(w)
      clock.bank=0;requestAnimationFrame(frame);return
    }
    if(selected==='auto'&&mobileHardware&&ui.screen==='play'&&!w.chapter?.film){
      const next=auto.sample(real,quality)
      if(next!==quality){quality=next;configure()}
    }
    const title=ui.screen!=='play'&&ui.screen!=='shop'&&ui.home==='title'&&ui.screen!=='lost'&&ui.screen!=='results'
    if(title){titleTime+=dt;draw(dt,true)}
    else if(ui.screen==='play') {
      const elapsed=clock.run(dt,tick,()=>w.slow>0?T.roll.slowRate:w.chapter?.echo?.spar?.slow ? .46 : 1)
      if(suspended&&!w.chapter?.echo){finishReplay();requestAnimationFrame(frame);return}
      draw(elapsed,false)
    }else if(!document.hidden)draw(0,false)
    if(!loading.hidden)loading.hidden=true
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
let renderer:THREE.WebGLRenderer|undefined
try{renderer=new THREE.WebGLRenderer({canvas,antialias:!touchDevice()||options().graphics==='high',powerPreference:'high-performance'})}
catch{unavailable()}
if(renderer)run(renderer)
