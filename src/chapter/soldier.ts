import { Body, clamp, type Point } from '../motion.ts'
import { enemies, type Kind } from './enemies.ts'
import { at } from './layout.ts'

export type State='patrol'|'investigate'|'pursue'|'wind'|'active'|'recover'|'stagger'|'dead'
export class Soldier extends Body {
  kind:Kind
  spec:typeof enemies[Kind]
  hp:number
  home:ReturnType<typeof at>
  patrol:Point[]
  waypoint=1
  suspicion=0
  memory={x:0,z:0}
  unseen=0
  state:State='patrol'
  elapsed=0; duration=1; hit=0; spent=false
  constructor(kind:Kind,x:number,z:number,px=x,pz=z){
    super(x,z,0,enemies[kind].radius)
    this.kind=kind; this.spec=enemies[kind]; this.hp=this.spec.hp
    this.home=at(z);this.patrol=[{x,z},{x:px,z:pz}]
  }
  set(state:State,time=1){
    this.state=state;this.elapsed=0;this.duration=time
    if(state==='wind')this.spent=false
  }
  get progress(){return clamp(this.elapsed/this.duration)}
  get attacking(){return this.state==='wind'||this.state==='active'}
  get shield(){return this.kind==='heavy'&&(this.state==='patrol'||this.state==='pursue')}
  get pose(){
    const t=this.progress
    if(this.state==='dead'||this.state==='stagger')return {action:this.state==='dead'?'dead':'hurt',t}
    if(this.attacking||this.state==='recover'){
      const u=this.state==='wind'?.22*t:this.state==='active'?.22+.32*t:.54+.46*t
      if(this.kind==='archer')return {action:'bow',t:u}
      return {action:this.kind==='heavy'?'heavy':'light',t:u}
    }
    return {action:this.kind==='archer'?'carryBow':this.shield?'block':'idle',t}
  }
}
