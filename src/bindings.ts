// One record per action. The two slots use physical KeyboardEvent codes or
// MouseEvent button numbers, independent of the displayed language and case.
export const actions={
  forward:['Move Forward','KeyW',''],
  backward:['Move Backward','KeyS',''],
  left:['Move Left','KeyA',''],
  right:['Move Right','KeyD',''],
  sprint:['Sprint','KeyQ',''],
  crouch:['Crouch','KeyC',''],
  jump:['Jump','Space',''],
  roll:['Dodge Roll','Shift',''],
  attack:['Attack','Mouse0','KeyJ'],
  block:['Block','Mouse2','KeyK'],
  parry:['Parry / Kick','KeyF',''],
  interact:['Interact','KeyE',''],
  wrath:['Ultimate','KeyG',''],
  potion:['Health Potion','KeyR',''],
  lock:['Lock On','KeyX','Mouse1'],
  lookLeft:['Look Left','ArrowLeft',''],
  lookRight:['Look Right','ArrowRight',''],
  lookUp:['Look Up','ArrowUp',''],
  lookDown:['Look Down','ArrowDown',''],
  dash:['Spectral Dash','KeyV',''],
  drag:['Drag Camera','KeyB','']
} as const

export type Action=keyof typeof actions
export type Slot=0|1
export type Bindings=Record<Action,[string,string]>
export const ids=Object.keys(actions) as Action[]
export const slots=[0,1] as const
export function defaultBindings():Bindings{
  return Object.fromEntries(ids.map(id=>[id,actions[id].slice(1)])) as Bindings
}
export const keyboardCode=(code:string)=>code.replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/,'$1')
export const mouseCode=(button:number)=>'Mouse'+button
const labels:Record<string,string>={
  Mouse0:'Left Mouse',Mouse1:'Middle Mouse',Mouse2:'Right Mouse',Mouse3:'Mouse 4',Mouse4:'Mouse 5',
  Control:'Ctrl',Meta:'Win / Cmd',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',
  Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'Caps Lock',
  PageUp:'Page Up',PageDown:'Page Down',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'
}
const compact:Record<string,string>={Mouse0:'LMB',Mouse1:'MMB',Mouse2:'RMB',Mouse3:'M4',Mouse4:'M5',Meta:'Meta'}
export function keyName(code:string,short=false){
  if(!code)return '—'
  return (short&&compact[code])||labels[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
}
export function keyText(map:Bindings,action:Action,both=false){
  return both?map[action].filter(Boolean).map(k=>keyName(k,true)).join(' / '):keyName(map[action][0],true)
}
export function dragText(map:Bindings){
  const code=map.drag[0]
  return code.startsWith('Mouse')?keyName(code)+' drag':keyName(code)+' + left drag'
}
export function valid(code:unknown):code is string{
  return typeof code==='string'&&/^[A-Z][A-Za-z0-9]{0,36}$/.test(code)&&
    !['Escape','Unidentified','Process','Fn','FnLock'].includes(code)&&keyboardCode(code)===code&&
    (!code.startsWith('Mouse')||/^Mouse[0-9]$/.test(code))
}
export function warning(code:string){
  if(/^Mouse[3-9]$/.test(code))return 'Your browser may use this button to go back or forward.'
  if(/^(F\d+|Tab|Alt|Control|Meta|Backspace|ContextMenu|PrintScreen|Browser\w+|PageUp|PageDown|Home|End|Enter|Delete|Insert|CapsLock|Pause|ScrollLock|NumLock)$/.test(code))
    return 'Browser or system shortcuts may override this key or interrupt play.'
  return ''
}
export function readBindings(saved?:Partial<Bindings>):Bindings{
  const map=defaultBindings(),used=new Set<string>()
  if(!saved)return map
  if(!saved.dash&&saved.drag){
    const used=new Set(Object.values(saved).flat())
    const free=['KeyB','KeyN','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP','KeyL','KeyM','KeyH','KeyZ','KeyK','KeyJ','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','F7','F8','F9','F10','Minus','Equal','BracketLeft','BracketRight','Backslash','Period','Comma','Slash','Backquote','Semicolon','Quote','Home','End'].find(k=>!used.has(k))!
    const drag=saved.drag
    saved={...saved,dash:['KeyV','']}
    if(drag[0]==='KeyV'&&!drag[1])saved.drag=[free,'']
    else if(used.has('KeyV'))saved.dash=[free,'']
  }
  for(const id of ids){
    const pair=saved[id]
    if(!Array.isArray(pair)||pair.length!==2||!valid(pair[0])||(pair[1]!==''&&!valid(pair[1])))return defaultBindings()
    for(const code of pair)if(code){
      if(used.has(code))return defaultBindings()
      used.add(code)
    }
    map[id]=[pair[0],pair[1]]
  }
  return map
}
export type Position={id:Action;slot:Slot}
export function owner(map:Bindings,code:string):Position|undefined{
  if(code)for(const id of ids)for(const slot of slots)if(map[id][slot]===code)return {id,slot}
}
// Propose changes on a copy so a declined swap never touches the draft.
// Swapping into an empty slot promotes the other action's spare binding.
// If that action has no spare, trade the two primaries to keep both usable.
export function propose(map:Bindings,to:Position,code:string){
  const {id,slot}=to
  const next=structuredClone(map)
  const other=owner(map,code)
  let conflict='',destination=slot
  if(other){
    if(other.id===id&&(other.slot===slot||!map[id][slot]))return {next,conflict,notice:''}
    if(!map[id][slot]&&!map[other.id][1])destination=0
    const old=map[id][destination]
    if(old)next[other.id][other.slot]=old
    else next[other.id]=[map[other.id][other.slot===0?1:0],'']
    conflict=keyName(code)+' belongs to '+actions[other.id][0]+'. '+
      (old?'Swap with '+keyName(old)+' on '+actions[id][0]+'?':
        'Move it to '+actions[id][0]+' and keep '+keyName(next[other.id][0])+' on '+actions[other.id][0]+'?')
  }
  next[id][destination]=code
  return {next,conflict,notice:warning(code)}
}
