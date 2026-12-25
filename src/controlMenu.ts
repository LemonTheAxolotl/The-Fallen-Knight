import {actions, defaultBindings, keyName, propose, slots, type Action, type Bindings, type Position} from './bindings.ts'
import type {Input} from './input.ts'

const movement:Action[]=['forward','backward','left','right','sprint','crouch','jump','roll','dash']
const combat:Action[]=['attack','block','parry','interact','wrath','potion','lock']
const camera:Action[]=['lookLeft','lookRight','lookUp','lookDown','drag']
const names=['Primary','Secondary']
const help='Select a binding to change it. Press Esc to stop listening.'

function group(title:string,rows:Action[]){
  return '<div class="keygroup"><div class="keyrow headings"><strong>'+title+'</strong><span>Primary</span><span>Secondary</span></div>'+
    rows.map(id=>'<div class="keyrow"><span>'+actions[id][0]+'</span>'+
      slots.map(slot=>'<div class="keyslot"><button data-key="'+id+'" data-slot="'+slot+'"></button>'+
        (slot?'<button class="unbind" data-clear="'+id+'" aria-label="Clear secondary for '+actions[id][0]+'" title="Clear secondary">×</button>':'')+
        '</div>').join('')+'</div>').join('')+'</div>'
}

export class ControlMenu{
  draft:Bindings
  private input:Input
  private root:HTMLElement
  constructor(root:HTMLElement,input:Input){
    this.root=root;this.input=input
    this.draft=structuredClone(input.settings.bindings)
  }
  html(){
    return '<div class="mapping"><div class="columns">'+group('Movement',movement)+
      '<div>'+group('Combat',combat)+'<div class="pausekey">Pause &amp; cancel <kbd>Esc</kbd></div></div></div>'+
      '<details><summary>Camera controls</summary>'+group('Camera',camera)+
      '<p>Move the mouse to orbit. Without mouse capture, hold the camera key and drag with the left button, or drag directly with an assigned mouse button.</p></details></div>'+
      '<div id="bindHelp" role="status">'+help+'</div>'+
      '<div class="keyactions"><button class="choice" data-action="reset">Reset to Defaults</button>'+
      '<button class="choice" data-action="cancel">Cancel</button><button class="choice primary" data-action="apply">Apply</button></div>'+
      '<dialog id="confirmKey" aria-labelledby="conflictTitle"><h3 id="conflictTitle"></h3><p></p><div>'+
      '<button class="choice" data-decision="no">Cancel</button><button class="choice primary" data-decision="yes"></button></div></dialog>'
  }
  private help(message:string){
    this.root.querySelector('#bindHelp')!.textContent=message
  }
  refresh(){
    for(const button of this.root.querySelectorAll<HTMLButtonElement>('[data-key]')){
      const {id,slot}=this.position(button)
      const key=this.draft[id][slot]
      const text=keyName(key)
      button.textContent=text
      button.classList.toggle('empty',!key)
      button.classList.remove('listening')
      button.setAttribute('aria-label',actions[id][0]+' '+names[slot]+', '+(key?text:'unbound'))
      if(slot)(button.nextElementSibling as HTMLElement).hidden=!key
    }
  }
  private position(button:HTMLButtonElement):Position{
    return {id:button.dataset.key as Action,slot:button.dataset.slot==='1'?1:0}
  }
  private change(map:Bindings,message='Press Apply to save your changes.'){
    this.draft=map;this.refresh();this.help(message)
  }
  handle(button:HTMLButtonElement){
    if(button.dataset.action==='reset'){
      this.change(defaultBindings(),'Defaults restored. Press Apply to save or Cancel to keep your previous bindings.')
      return true
    }
    if(button.dataset.clear){
      const id=button.dataset.clear as Action
      this.draft[id][1]=''
      this.change(this.draft)
      ;(button.previousElementSibling as HTMLElement).focus()
      return true
    }
    if(!button.dataset.key)return false
    const target=this.position(button)
    button.classList.add('listening')
    if(target.slot)(button.nextElementSibling as HTMLElement).hidden=true
    button.textContent='Press any key'
    this.help('Press a key or mouse button for '+actions[target.id]+'. Esc cancels.')
    this.input.listen(code=>{
      this.refresh()
      if(!code){this.help(code===null?help:'This input is unavailable. Choose a different key.');return}
      const {next,conflict,notice}=propose(this.draft,target,code)
      if(!conflict&&!notice){this.change(next);return}
      const dialog=this.root.querySelector<HTMLDialogElement>('#confirmKey')!
      dialog.querySelector('h3')!.textContent=conflict?'Swap keys?':'Browser shortcut'
      dialog.querySelector('p')!.textContent=[conflict||'Use '+keyName(code)+' for '+actions[target.id]+'?',notice].join(' ')
      dialog.querySelector('[data-decision=yes]')!.textContent=conflict?'Swap':'Use anyway'
      dialog.onclick=e=>{
        const choice=(e.target as HTMLElement).closest('button')?.dataset.decision
        if(choice)dialog.close(choice)
      }
      dialog.returnValue=''
      dialog.onclose=()=>{
        if(dialog.returnValue==='yes')this.change(next)
        else this.help(help)
        button.focus({preventScroll:true})
      }
      dialog.showModal()
    })
    return true
  }
}
