import '@fontsource/cinzel/latin-500.css'
import '@fontsource/cinzel/latin-600.css'
import './style.css'
import { saveOptions, type Options, type Input } from './input.ts'
import { dragText, keyName, keyText, owner, type Action } from './bindings.ts'
import { ControlMenu } from './controlMenu.ts'
import { preference, configure } from './chapter/tutorial.ts'
import { mobileDefaults,selection,touchMenu,type Graphics,type Mode } from './mobileSettings.ts'
import { symbols } from './touchArt.ts'
import { T } from './tuning.ts'
import type { World } from './world.ts'
import type { Film } from './chapter/cinematics.ts'
import { ending } from './chapter/dialogue.ts'
import {journey} from './woods/saves.ts'
import {goods,offer,descriptions} from './woods/merchant.ts'
import { loadCheckpoint } from './chapter/checkpoints.ts'
import { objective } from './chapter/objectives.ts'

const paths:Record<string,string>={
  sword:'M9 13 18 3l4-1-1 4-10 10m-5-5 7 7m-5-2-5 5m-1-2 3 3',
  keys:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z M6 9h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3 M6 12h.3m3.7 0h.3m3.7 0h.3m3.7 0h.3 M8 15.5h8',
  settings:'M10 2h4l.6 2.6 2.4 1.3 2.6-.6 2 3.4-1.9 2v2.6l1.9 2-2 3.4-2.6-.6-2.4 1.3L14 22h-4l-.6-2.6L7 18.1l-2.6.6-2-3.4 1.9-2v-2.6l-1.9-2 2-3.4 2.6.6 2.4-1.3Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m-6 0 6-6',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  back:'m10 5-7 7 7 7M3 12h18',
  retry:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  potion:'M9 3h6M10 4v4a7 7 0 1 0 4 0V4m-8 9q3-2 6 0t6 0',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
  heart:'M12 21 3 12C-3 3 8 0 12 7 16 0 27 3 21 12Z',
  bell:'M4 17h16l-2-4v-3a6 6 0 1 0-12 0v3zm6 3q2 3 4 0M12 4V2',
  gate:'M4 21V10a8 8 0 0 1 16 0v11M8 5v16m4-18v18m4-16v16M4 12h16',
}
const icon=(name:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
const $=(id:string)=>document.getElementById(id)!
const reveal=(id:string,show:boolean)=>{$(id).hidden=!show}
const label=(id:string,s:string)=>{const el=$(id); if(el.textContent!==s)el.textContent=s}
const b=(id:string,name:string,ico:string,primary=false)=>'<button data-action="'+id+'" class="choice '+(primary?'primary':'')+'">'+icon(ico)+'<span>'+name+'</span></button>'
const line='<div class="rule"><em></em></div>'
const crest='<div class="crest"><img src="./crest.svg" alt=""></div>'
const hints={
  chop:'Wait until the axe starts to fall. Roll diagonally forward past his shoulder, then strike.',
  sweep:'Press {parry} as the axe reaches you to parry the sweep. Holding your shield also works.',
  dash:'The double horn warns of an unblockable rush. Step sideways and let him hit the wall.',
  slam:'Jump as the shockwave reaches your feet, or roll through it. Your shield cannot stop it.'
}
type Screen='title'|'pause'|'settings'|'mobile'|'controls'|'guide'|'play'|'lost'|'results'|'confirm'|'chapters'|'shop'
export class Interface {
  private teaching=false
  private skipCode?:string
  screen:Screen='title'
  home:Screen='title'
  options:Options
  root=$('interface')
  private remembered=.55
  private input:Input
  private editor?:ControlMenu
  private key=(id:Action,both=false)=>keyText(this.options.bindings,id,both)
  private refreshKeys(){
    // The mouse can be captured during play. Offer an unbound keyboard shortcut too.
    this.skipCode=['Enter','KeyY','KeyN','KeyP','Digit0','Backquote','BracketRight'].find(code=>!owner(this.options.bindings,code))
    label('parrySkipKey',keyName(this.skipCode??''))
    $('parrySkipKey').hidden=!this.skipCode
    label('skipKey',this.key('jump'))
    label('wrathKey',this.key('wrath'))
    label('potionKey',this.key('potion'))
    const orbit=this.key('lookLeft')+' '+this.key('lookRight')+' '+this.key('lookUp')+' '+this.key('lookDown')
    label('aimHelp','Orbit with '+orbit+' or '+dragText(this.options.bindings)+' · Lock on with '+this.key('lock',true))
    $('prompt').dataset.text=''
  }
  private onChoose:(action:string)=>void
  private onChange:()=>void
  constructor(input:Input,choose:(a:string)=>void,change:()=>void){
    this.input=input;this.options=input.settings;this.onChoose=choose;this.onChange=change
    this.refreshKeys()
    $('parrySkip').onclick=()=>this.onChoose('skip-parry')
    document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon!))
    this.root.addEventListener('click',e=>{
      const button=(e.target as HTMLElement).closest('button')
      if(!button)return
      if(this.screen==='controls'&&this.editor?.handle(button))return
      const a=button.dataset.action
      if(!a)return
      if(a==='settings'||a==='controls'||a==='guide'||a==='mobile'||a==='chapters')this.show(a)
      else if(a==='arrange')this.input.touch?.edit()
      else if(a==='reset-mobile'){this.options.mobile=mobileDefaults();this.save();this.show('mobile')}
      else if(a==='apply'&&this.editor){
        this.options.bindings=structuredClone(this.editor.draft)
        this.input.clear()
        this.refreshKeys()
        if(this.save())this.show(this.home)
        else label('bindHelp','Controls applied for this session. Local storage is unavailable.')
      }
      else if(a==='back'||a==='cancel')this.show(this.home)
      else if(a==='full'){
        if(document.fullscreenElement)void document.exitFullscreen()
        else document.documentElement.requestFullscreen?.().catch(()=>{})
      }else if(a==='mute'){
        const s=this.options
        if(s.volume>0){this.remembered=s.volume; s.volume=0}
        else s.volume=this.remembered
        this.save();this.show('title')
      }else this.onChoose(a)
    })
    this.root.addEventListener('input',e=>{
      const field=e.target as HTMLInputElement
      const k=field.name
      if(k==='tutorial'){
        const on=(field as HTMLInputElement).checked
        configure(on,on&&preference.step==='done'?'move':preference.step)
        this.onChoose('toggle-echo')
        return
      }
      if(k==='mode')this.options.mode=field.value as Mode
      else if(k==='graphics')this.options.graphics=field.value as Graphics
      else if(k==='mobile-left')this.options.mobile.left=field.checked
      else if(k.startsWith('mobile-')){
        this.options.mobile[k.slice(7) as 'size'|'opacity'|'stick'|'sensitivity']=Number(field.value)
        label(k+'val',field.value+'%')
      }else if(k==='volume'||k==='sensitivity'){
        this.options[k]=Number(field.value)/100; label(k+'val',field.value+'%')
      }else if(k==='reduced'||k==='warnings')this.options[k]=field.checked
      this.save()
    })
    document.addEventListener('keydown',e=>{
      if(this.screen==='play'&&!$('parrySkip').hidden&&e.code===this.skipCode&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
        e.preventDefault();this.onChoose('skip-parry');return
      }
      if(e.code==='Escape'&&this.screen==='shop'){this.onChoose('leave-shop');return}
      if(e.code==='Escape'&&this.screen==='chapters'){this.show('title');return}
      if(this.screen==='play'||this.root.querySelector('dialog[open]')||this.input.touch?.editing||e.target instanceof HTMLSelectElement)return
      if(e.code==='Escape'&&!e.repeat && this.editor)this.show(this.home)
      if(e.code==='ArrowDown'||e.code==='ArrowUp'){
        const list=[...this.root.querySelectorAll<HTMLElement>('button,input,select,summary')].filter(el=>el.getClientRects().length)
        const i=list.findIndex(el=>el===document.activeElement)
        list[(i+(e.code==='ArrowDown'?1:-1)+list.length)%list.length]?.focus(); e.preventDefault()
      }
    })
    this.show('title')
  }
  save(){
    const saved=saveOptions(this.options)
    this.onChange()
    return saved
  }
  show(screen:Screen,w?:World) {
    const o=this.options
    if(screen==='settings'||screen==='controls'||screen==='guide'||screen==='mobile')this.editor??=new ControlMenu(this.root,this.input)
    else this.editor=undefined
    this.screen=screen
    if(screen==='pause'&&w)this.teaching=!!w.chapter?.echo
    if(screen==='title'||screen==='pause')this.home=screen
    document.body.className=screen==='play'?'playing':screen==='title'?'opening':'modal'
    reveal('cinema',false)
    reveal('hud',screen==='play')
    reveal('damage',false)
    const back=b('back','Back','back')
    const links=b('controls','Controls','keys')+b('settings','Settings','settings')
    if(screen==='play'){this.root.innerHTML='';return}
    if(screen==='title'){
      const saved=loadCheckpoint()
      const j=journey(saved)
      this.root.innerHTML='<div id="title">'+crest+
      '<h1>The Fallen <strong>Knight</strong></h1><div class="chapter"><span>'+(j?'II · The Whispering Woods':'I · The Escape from Ironhold')+'</span></div>'+
      '<nav>'+(saved&&!saved.complete?b('continue','Continue','gate',true):j?b('woods',j.complete?'Replay Woods':'Continue Adventure','gate',true):'')+b('play',saved?.complete?'Replay Chapter 1':'New Escape','sword',!saved&&!j)+b('chapters','Chapter Selection','gate')+b('practice','Boss Practice','bell')+links+'</nav></div>'+
      '<div class="version">v0.3</div><div class="tools"><button data-action="mute" aria-label="Toggle sound" title="Toggle sound">'+icon(o.volume?'sound':'mute')+
      '</button><button data-action="full" aria-label="Fullscreen" title="Fullscreen">'+icon('full')+'</button></div>'
    }else{
      const header=(title:string)=>'<h2>'+title+'</h2>'+line
      let body=''
      if(screen==='chapters'){
        const j=journey()
        const saved=loadCheckpoint()
        body=header('Chapters')+'<nav>'+b(saved&&!saved.complete?'continue':'play','I · The Escape from Ironhold','gate')+
          (j?b('woods',j.complete?'II · Replay the Woods':'II · The Whispering Woods','sword',true):'<p>II · The Whispering Woods · Locked</p>')+
          '<p>III · The Abandoned Kingdom · Locked</p>'+(j?.practiceUnlocked?b('king','Antler King Practice','bell'):'')+back+'</nav>'
      }
      if(screen==='shop'&&w){
        body=header('Road merchant')+'<p>'+w.chapter!.gold+' gold · '+w.player.bonus+' bonus sword damage</p>'+
        goods.map((_,i)=>{
          const o=offer(w,i)
          return '<button class="buy" data-action="buy'+i+'" '+(o.can?'':'disabled')+'><span>'+o.label+' · '+o.current+(o.full?' max':' → '+o.next)+'<small>'+descriptions[i]+'</small></span><b>'+o.price+' gold</b></button>'
        }).join('')+b('leave-shop','Leave','back')
      }
      if(screen==='confirm')body=header('Start a new game?')+'<p>This will overwrite your saved Chapter 1 progress'+(loadCheckpoint()?.complete?' and completion mark':'')+'.</p><nav>'+b('confirm-play','Start New Game','sword',true)+b('cancel-play','Keep Saved Progress','back')+'</nav>'
      if(screen==='pause')body=header('Paused')+'<nav>'+b('resume','Resume','sword',true)+
        (this.teaching?b('skip-challenge','Skip Challenge','sword')+b('skip-tutorial','Skip Tutorial','back'):'')+links+b('title','Main menu','back')+'</nav>'
      if(screen==='lost'&&w){
        const c=w.chapter
        const touch=this.input.touch?.enabled
        const parry=touch?'Parry':this.key('parry')
        const hint=c?.equipped===false?'Tap '+(touch?'Crouch':this.key('crouch'))+' to crouch. Slip along the right wall while the watch looks away.':c?.lastEnemy==='Archer'?'Raise your shield toward the archer or roll as the arrow arrives.':
          c?.lastEnemy==='Heavy Guard'?'A heavy strike breaks his guard. Parry the sword as it falls.':
          c?.lastEnemy?'Keep both guards in front of you. Tap '+parry+' as the blade swings.':hints[w.lastHit].replace('{parry}',parry)
        body=header('You fell')+'<p>'+hint+'</p><nav>'+(c?b('respawn',c.rested?'At Campfire':c.equipped?'At Armoury':'At Prison Cell','retry',true)+b('title','Main menu','back'):
          b('retry','Retry Duel','retry',true)+b('practice','Return to Practice','back'))+'</nav>'
      }
      if(screen==='results'&&w){
        const s=w.stats, seconds=Math.floor(w.fightTime)
        body=header('Gate Unsealed')+'<dl>'+[
          ['Duel time',Math.floor(seconds/60)+'m '+seconds%60+'s'],['Damage taken',s.damage],
          ['Perfect dodges',s.perfect],['Successful parries',s.parries]
        ].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl><nav>'+b('retry','Rematch','retry',true)+b('practice','Return to Practice','back')+'</nav>'
      }
      if(screen==='results'&&w?.chapter){
        const seconds=Math.floor(w.time),minutes=Math.floor(seconds/60)
        const playtime=minutes+'m '+String(seconds%60).padStart(2,'0')+'s'
        body=header('Chapter Complete')+'<p>'+ending+'</p><dl>'+[
          ['Playtime',playtime],['Enemies defeated',w.kills],['Deaths',w.deaths],['Perfect dodges',w.stats.perfect]
        ].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+b('title','Main menu','back',true)
      }
      const forest=w?.chapter?.woods
      if(screen==='lost'&&forest)body=header('You fell')+'<p>Watch the wind-up. Roll as the strike begins.</p><nav>'+b('forest-retry',forest.king?'Retry Antler King':'Return to checkpoint','retry',true)+b('title','Main menu','back')+'</nav>'
      if(screen==='results'&&w&&forest){
        const j=forest.data
        body=header(forest.practice?'Guardian freed':'Chapter II Complete')+'<p>The Whispering Woods · Royal seal received</p><dl>'+
          [['Time',Math.floor(w.time/60)+'m '+Math.floor(w.time%60)+'s'],['Enemies defeated',w.kills],['Deaths',w.deaths],['Gold collected',j.earned],['Secrets discovered',j.claimed.filter(x=>['letter','chest','cache','relic'].includes(x)).length+' / 4'],['Perfect dodges',w.stats.perfect]].map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl><p>Chapter III · Coming Soon</p><nav>'+b('king','Antler King Practice','retry')+b('title','Main menu','back')+'</nav>'
      }else if(screen==='results'&&w?.chapter&&!w.chapter.practice){journey();body+=b('woods','Continue Adventure','gate',true)}
      const tabs=header('Settings')+'<div class="tabs" role="tablist" aria-label="Settings">'+
        [['settings','General'],['controls','Controls'],['mobile','Mobile'],['guide','Field Guide']].map(([id,text])=>
          '<button role="tab" aria-selected="'+(id===screen)+'" data-action="'+id+'">'+text+'</button>').join('')+'</div>'
      if(screen==='controls')body=tabs+this.editor!.html()
      if(screen==='mobile')body=tabs+'<strong>Mobile Controls</strong>'+touchMenu(o.mobile)+back
      if(screen==='guide'){
        const key=(id:Action)=>'<kbd>'+(this.input.touch?.enabled&&id in symbols?symbols[id as keyof typeof symbols][0]:this.key(id,true))+'</kbd>'
        body=tabs+'<p><strong>Escape</strong> · Tap '+key('crouch')+' to crouch. Hide behind crates when the watch grows suspicious. '+(this.input.touch?.enabled?'Tap ':'Hold ')+key('sprint')+' to sprint. Crouching cancels sprinting and vice versa. Use '+key('interact')+' to take items.</p>'+
          '<p><strong>Strike</strong> · Tap '+key('attack')+' for a quick attack or hold for 0.35 seconds and release for a heavy blow. Before recovering your gear, you punch and '+key('parry')+' delivers a kick.</p>'+
          '<p><strong>Defend</strong> · Hold '+key('block')+' to block the chop or sweep. Face the axe and tap '+key('parry')+' to parry a sweep. Sidestep the charge and press '+key('jump')+' to jump the ground wave.</p>'+
          '<p><strong>Perfect dodge</strong> · Roll with '+key('roll')+' as the blade falls. The bell grants one stronger counter. Tap attack as you rise to queue a cut.</p>'+
          '<p><strong>Wrath of the Fallen</strong> · Hits, perfect dodges and parries build charge. At 100%, press '+key('wrath')+' with 50 stamina to deal 150 damage within 5 m once per duel. Avoid hits for 1.5 seconds.</p>'+
          '<p><strong>Whispering Woods</strong> · Rest at a fire or trade with '+key('interact')+'. At the shrine, use '+key('dash')+' to cross 5 m through foes for 30 stamina. Recharge takes 8 seconds. Parry the spear sweep, jump the wave and leave marked ground.</p>'+
          '<p><strong>Supplies</strong> · Press '+key('potion')+' to drink a potion. Lock on with '+key('lock')+'.</p>'+back
      }
      if(screen==='settings'){
        const slider=(name:'sensitivity'|'volume',title:string,max:number,min=0)=>{
          const val=Math.round(o[name]*100)
          return '<label>'+title+'<output id="'+name+'val">'+val+'%</output><input type="range" name="'+name+'" min="'+min+'" max="'+max+'" step="5" value="'+val+'"></label>'
        }
        const toggle=(name:'reduced'|'warnings',title:string)=>'<label>'+title+'<input type="checkbox" name="'+name+'" '+(o[name]?'checked':'')+'></label>'
        body=tabs+'<div class="prefs">'+selection('mode','Input mode',['auto','desktop','mobile'],o.mode)+
          selection('graphics','Graphics',['auto','low','medium','high'],o.graphics)+
          slider('sensitivity','Mouse sensitivity',250,20)+slider('volume','Sound volume',100)+
          toggle('reduced','Reduced camera shake')+toggle('warnings','Attack warnings')+
          '<label>Echoes of the Past<input name="tutorial" type="checkbox" '+(preference.enabled?'checked':'')+'></label>'+
          '<button class="choice" data-action="replay-echo">Replay Tutorial</button></div>'+back
      }
      this.root.innerHTML='<section class="'+screen+'">'+body+'</section>'
    }
    if(screen==='controls')this.editor!.refresh()
    this.root.querySelector<HTMLElement>(this.editor?'[aria-selected=true]':'button,input')?.focus({preventScroll:true})
  }
  cinema(film?:Film|import('./woods/cinema.ts').Sequence,resting=false){
    reveal('cinema',!!film||resting);reveal('hud',!film)
    $('hud').classList.toggle('resting',resting)
    $('cinema').classList.toggle('resting',resting)
    if(resting){label('caption','');$('black').style.opacity='0';return}
    if(!film)return
    reveal('damage',false)
    label('caption',film.caption)
    $('cinema').classList.toggle('reveal',film.kind==='armour'||film.caption.startsWith('CHAPTER')||film.kind==='rise')
    $('black').style.opacity=String(Math.max(0,1-film.time/(film.kind==='escape'?1.4:.34)))
  }
  hud(w:World,drag:boolean,dt:number){
    reveal('parrySkip',!!w.chapter?.echo?.spar?.canSkip)
    const bare=w.chapter?.equipped===false
    reveal('wrathBar',!bare)
    $('pots').parentElement!.hidden=bare
    const p=w.player,boss=w.boss
    const woods=w.chapter?.woods,king=woods?.king
    const dash=$('spectral')
    dash.hidden=!woods?.data.dash
    if(woods?.data.dash)dash.textContent=(this.input.touch?.enabled?'':this.key('dash',true)+' · ')+'Spectral Dash '+(woods.dash.wait?woods.dash.wait.toFixed(1)+'s':'✦')
    for (const [name,f] of [['hp',p.hp/p.maxHP],['sp',p.stamina/p.maxStamina],['wrath',w.wrath/T.wrath.max],['bhp',king?king.hp/king.spec.hp:boss.hp/T.boss.hp]] as const) {
      $(name).style.transform='scaleX('+f+')'
    }
    label('health',String(p.hp));label('stamina',String(Math.ceil(p.stamina)))
    label('pots',String(p.potions))
    label('wrathValue',woods?.spent||w.wrathImpact&&w.mode!=='escape'?'Spent':w.wrath+'%')
    $('wrathBar').classList.toggle('full',w.wrath===T.wrath.max)
    reveal('boss',w.fighting||!!king)
    label('bossName',king?'The Antler King · '+['I','II','III'][woods!.guardian.phase-1]:'The Executioner')
    $('boss').classList.toggle('antler',!!king)
    reveal('quest',!!w.chapter)
    reveal('goal',!w.chapter&&((w.mode==='practice'&&!w.nearby)||w.mode==='won'))
    const goal=w.mode==='won'?icon('gate')+'Walk to the open gate':icon('bell')+'Ring the challenge bell'
    if($('goal').dataset.mode!==w.mode){$('goal').innerHTML=goal;$('goal').dataset.mode=w.mode}
    const prompt=w.chapter?objective(w).prompt:w.nearby?'Ring the bell':''
    reveal('prompt',!!prompt)
    const touch=this.input.touch?.enabled
    const promptKey=prompt+(touch?'touch':'')
    if(prompt&&$('prompt').dataset.text!==promptKey){
      $('prompt').dataset.text=promptKey
      if(touch)$('prompt').textContent=prompt.startsWith('to recover')?'Recover equipment':prompt
      else $('prompt').innerHTML=(prompt.startsWith('to recover')?'Press ':'')+'<kbd>'+this.key('interact',true)+'</kbd> '+prompt
    }
    reveal('aimHelp',drag&&!w.locked&&w.time<12&&!w.chapter)
    const warn=this.options.warnings && (king?king.state==='wind':boss.state==='wind'&&w.fighting)
    reveal('telegraph',warn)
    if(warn)label('telegraph',king?woods!.guardian.label:({chop:'Overhead chop',sweep:'Wide sweep',dash:'⚠  Charge',slam:'⚠  Ground slam'})[boss.attack])
    const note=w.mode==='won'&&w.endTime<2.3?'Executioner slain':
      p.action==='wrath'?'Wrath of the Fallen':
      p.ready?(p.stamina>=T.heavy.cost?'Heavy ready':'Need stamina'):w.messageTime>0?w.message:
      p.action==='drink'?'Drinking…':p.buff>0?'Counter ready':w.mode==='intro'?'The gatekeeper approaches':''
    reveal('notice',!!note)
    if(note)label('notice',note)
    reveal('damage',w.flash>0)
    $('damage').style.opacity=String(w.flash*2)
  }
}
