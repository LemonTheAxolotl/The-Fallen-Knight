import * as T from 'three'
import { Batch,Masonry,surface,chain,arch,banner,rock,v,color,wood,iron,gold,randomStream,radialMap,flameShader } from '../arena.ts'
import { ground,rooms,blocks,sites,type Room,type Area } from './layout.ts'
import type { World } from '../world.ts'
import { distance } from '../motion.ts'
import { Cell } from './cell.ts'
import { Workshop, furniture } from './workshop.ts'

const coal=color(0x282429), pale=color(0xa29a88), rust=color(0x584438)
const halo=radialMap()

export class Ironhold {
  root=new T.Group()
  private sections:{room:Room;group:T.Group}[]=[]
  private doors=new Map<Area,T.Object3D>()
  private embers:T.Group[]=[]
  private flame=flameShader()
  private lamps=[0,1,2,3].map(()=>new T.PointLight(0xff8c38,14,7,1.7))
  private key=new T.Group()
  private rand=randomStream()
  private cell:Cell
  private workshop:Workshop
  constructor(scene:T.Scene){
    scene.add(this.root)
    this.root.add(...this.lamps)
    for(const room of rooms)if(room.id!=='court'&&room.id!=='forest')this.build(room)
    const section=(id:Area)=>this.sections.find(s=>s.room.id===id)!.group
    this.cell=new Cell(section('cell'))
    this.workshop=new Workshop(section('armoury'),section('storage'))
    const key=new Batch()
    key.stamp(new T.TorusGeometry(.164,.035,8,20),v(0,.21,0),v(1,1,1),gold)
    key.box(0,-.127,0,.066,.5,.068,gold)
    for(const y of [-.22,-.34])key.box(.082,y,0,.16,.07,.07,gold)
    key.finish(this.key,new T.MeshBasicMaterial({color:0xffdc79}))
    this.key.add(this.glow(1.95,0xffb21a))
    this.root.add(this.key)
  }
  private glow(size:number,tint:number){
    const m=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,blending:T.AdditiveBlending,
      depthWrite:false,color:tint,opacity:.7}))
    m.scale.setScalar(size)
    return m
  }
  private fire(group:T.Group,x:number,y:number,z:number,scale:number){
    const g=new T.Group()
    g.position.set(x,y,z);g.scale.setScalar(scale)
    const camp=scale>1
    for(let i=0;i<(camp?8:1);i++){
      const a=i*2.4,r=i?.15:0
      const tongue=new T.Mesh(new T.PlaneGeometry(camp?.9:.57,camp?(i?1.15:1.94):.99),this.flame)
      tongue.position.set(Math.sin(a)*r,i?.018:.19,Math.cos(a)*r)
      g.add(tongue)
    }
    g.add(this.glow(2.6,0xff801b));group.add(g);this.embers.push(g)
  }
  private build(r:Room){
    const group=new T.Group(),m=new Masonry(),metal=new Batch(),oak=new Batch(),cloth=new Batch()
    const rand=this.rand,stone=()=>color(0x827e74).multiplyScalar(.56+rand()*.6)
    this.root.add(group);this.sections.push({room:r,group})
    const h=ground(r.south),z0=r.north,z1=r.south,len=z1-z0,mid=(z0+z1)*.5,w=r.half
    const torch=(x:number,z:number)=>{
      const y=ground(z)+1.94
      metal.rod(v(x+.34*Math.sign(x),y-.46,z),v(x,y,z),.061,iron)
      metal.pillar(x,y-.128,z,.095,.21,iron,1.72)
      for(let i=0;i<6;i++)metal.pillar(x+Math.sin(i*1.047)*.14,y,z+Math.cos(i*1.047)*.14,.016,.28,iron)
      this.fire(group,x,y+.16,z,1)
    }
    const course=(x:number,z:number,width:number,depth:number,height:number,base:number,side=false)=>{
      const rows=Math.max(1,Math.floor(height/.395))
      const span=side?depth:width
      m.box(x,base+height/2,z,width-.09,height-.03,depth-.09,coal)
      for(let j=0;j<rows;j++){
        let t=0
        while(t<span-.025){
          let size=.74+.53*rand()
          if(j%2&&t===0)size*=.56
          if(t+size>span-.27)size=span-t
          const a=t+size*.5-span*.5
          m.box(x+(side?0:a),base+(j+.5)*height/rows,z+(side?a:0),
            side?width+.06*rand():size-.014,height/rows-.018,side?size-.014:depth+.06*rand(),stone(),.01*(rand()-.5))
          t+=size
        }
      }
    }
    const bars=(x:number,z:number,width:number)=>{
      metal.place(x,h,z,x<0?Math.PI/2:-Math.PI/2)
      for(let i=-width/2;i<=width/2;i+=.193){
        metal.pillar(i,0,0,.034,3.55,iron)
        for(const y of [.36,1.25,2.89])metal.box(i,y,.064,.055,.055,.05,gold)
      }
      for(const y of [.36,1.25,2.89])metal.box(0,y,0,width,.085,.11,iron)
      metal.place(0,0,0)
    }
    // Coursed prison walls and recessed barred cells.
    for(const o of blocks.filter(o=>o.area===r.id)){
      const {x,z,w:width,d}=o,base=ground(z)
      switch(o.kind){
        case 'wall':{
          const cells=(r.id==='corridor'||r.id==='cell'&&x<0)&&x!==0
          const shift=cells?1.65*Math.sign(x):0
          course(x+shift,z,width,d,r.height+Math.abs(r.rise),Math.min(h,h+r.rise),d>width)
          if(cells){
            const n=Math.round(len/4.4)
            m.box(x+shift/2,h-.14,z,2.4,.28,len,stone())
            for(let j=0;j<n;j++){
              const p=z0+(j+.5)*len/n
              bars(x-Math.sign(x)*.34,p,len/n)
              m.place(x,h,p,x<0?Math.PI/2:-Math.PI/2)
              arch(m,0,2.23,len/n*.4,.38,.51,stone)
              m.place(0,0,0)
              course(x,p+len/n*.5,.94,.67,4.7,h,true)
              metal.box(x,h+1.35,p,.19,.29,.25,rust)
            }
          }
          if(d>width)for(let a=z0+.3;a<z1;a+=1.2)m.box(x,h+Math.max(0,r.rise)+r.height+.32,a,.93,.65,.77,stone())
          break
        }
        case 'partition':
          course(x,z,width,.64,r.height,base)
          if(r.id==='cell'){
            const side=Math.sign(x-r.gate)
            for(let j=0;j<10;j++){
              const size=.12+.183*rand()
              m.stamp(rock,v(r.gate+side*(1.54+.08*rand()),.19+j*.36,z+.09),v(size,.245,.36),stone())
            }
            for(let j=0;j<7;j++){
              m.stamp(rock,v(r.gate+side*(.11+j*.21),3.51-.057*j,z+.08),v(.22,.16+.13*rand(),.327),stone())
            }
            for(let i=0;i<37;i++){
              const a=.09+rand()*.25
              m.stamp(rock,v(r.gate+side*(r.width/2+rand()*1.1),base+rand()*.12,z+rand()*1.45),v(a,a*.78,a),stone())
            }
            for(let j=0;j<4;j++)m.box(r.gate+side*(1.65-.128*j),2.41+j*.34,z,.37+.08*j,.33,.75,stone(),.065*(rand()-.5))
            if(side>0)course(r.gate,z,r.width,.64,1.47,3.53)
          }
          break
        case 'door':{
          const door=new Batch()
          for(let i=-width/2;i<=width/2+.01;i+=.25){
            door.pillar(i,.23,0,.049,5.4,iron)
            door.rod(v(i,.32,0),v(i,0,0),.095,iron,0,4)
          }
          for(const y of [.45,1.51,3.12,4.23])door.box(0,y,0,width,.116,.15,iron)
          door.box(0,1.51,.09,.4,.43,.1,gold)
          const mesh=door.finish(group,surface('forged'),true)
          mesh.position.set(x,base,z);this.doors.set(r.id,mesh)
          break
        }
        case 'bench':case 'barrel':case 'stand':case 'shelf':
          furniture(o,oak,metal)
          break
        case 'crate':
          for(let j=0;j<2;j++){
            const y=base+.5+j*.98,a=width*(j?.66:.98),b=d*(j?.68:.97)
            oak.box(x,y,z,a,.98,b,wood)
            for(const s of [-1,1]){
              for(const t of [-1,1]){
                oak.box(x+s*a*.46,y,z+t*b*.47,.13,1.04,.14,rust)
                metal.box(x,y+t*.38,z+s*b*.5,a,.059,.067,iron)
                oak.box(x+s*a*.5,y+t*.411,z,.13,.099,b,rust)
              }
              oak.box(x,y,z+s*b*.502,a*.94,.12,.062,rust,s*.54)
            }
          }
          break
        case 'rack':
          for(const y of [.39,1.24])oak.box(x,y,z,1.17,.14,d,wood)
          for(let i=0;i<11;i++){
            const a=z-d/2+.34+i*.51
            oak.rod(v(x+.51,0,a),v(x-.39,2.6,a),.043,wood)
            metal.rod(v(x-.39,2.6,a),v(x-.52,2.99,a),.121,pale,0,4)
            metal.box(x+.61,.82,a,.065,1.22,.085,pale,0,0,.16)
            metal.box(x+.61,1.36,a,.086,.084,.39,gold)
            oak.box(x+.61,1.54,a,.062,.35,.062,rust)
          }
          break
        case 'pillar':
          m.pillar(x,h,z,.61,7,stone(),.86,12)
          for(const dy of [.2,.51,3.7,6.3])m.pillar(x,h+dy,z,.72,.22,pale,1,12)
          break
        case 'fire':
          for(let i=0;i<13;i++){
            const a=i*Math.PI*2/13
            m.stamp(rock,v(x+.73*Math.sin(a),.11,z+.73*Math.cos(a)),v(.247,.18,.22),stone())
            oak.rod(v(x+.52*Math.sin(a),0,z+.52*Math.cos(a)),v(x,.59,z),.093,rust)
          }
          this.fire(group,x,.58,z,2.47)
          break
      }
    }
    if(r.rise){
      const n=sites.steps
      for(let i=0;i<n;i++){
        const z=z1-(i+.5)*len/n,y=ground(z)
        m.box(0,y-.16,z,2*w,.32,len/n+.003,stone())
        m.box(0,y-.027,z+Math.sign(r.rise)*len/n*.46,2*w,.048,.06,pale)
      }
      for(const s of [-1,1])for(const y of [.55,1.08])oak.rod(v(s*(w-.1),h+y,z1),v(s*(w-.1),h+r.rise+y,z0),.07,wood)
    }else{
      const n=Math.ceil(len/.862)
      for(let i=0;i<n;i++){
        const d=len/n,z=z0+(i+.5)*d
        let x=-w
        while(x<w-.05){
          let a=.89+rand()*.73
          if(a+x>w-.35)a=w-x
          const tint=r.id==='yard'?0x676b69:r.id==='armoury'?0x706151:0x666362
          m.box(x+a*.5,h-.11+rand()*.009,z,a-.012,.211,d-.012,color(tint).multiplyScalar(.76+.38*rand()))
          x+=a
        }
      }
      m.box(0,h-.175,mid,2*w,.285,len,coal)
      for(const s of [-1,1]){
        for(let i=0;i<45;i++){
          const a=.018+rand()**3*.153
          m.stamp(rock,v(s*(w-.02-rand()**2*.66),h+.013,z0+rand()*len),v(a,a*.68,a),stone())
        }
        for(let z=z0+3.5;z<z1;z+=8)if(r.id!=='cell'&&!(r.id==='storage'&&s<0))torch(s*(w-.64),z)
      }
    }
    if(r.id!=='cell'&&r.id!=='descent'){
      const base=h+r.rise
      m.place(r.gate,base,z0)
      arch(m,0,2.88,r.width/2,.45,.53,()=>pale,17)
      for(const s of [-1,1]){
        const x=s*(r.width/2+.24)
        for(let j=0;j<8;j++)m.box(x,(j+.5)*.36,0,.52,.348,1.01,stone())
        m.box(x,2.81,0,.65,.18,1.24,pale)
      }
      m.place(0,0,0)
      if(r.id!=='ascent')for(const s of [-1,1]){
        if(Math.abs(r.gate+s*(r.width/2+1))<w)banner(cloth,r.gate+s*(r.width/2+1),base+4.26,z0+.46)
      }
    }
    if(['armoury','corridor','tower','cell','storage','gallery'].includes(r.id)){
      const roof=h+r.height+.22
      if(r.id!=='tower')oak.box(0,roof+.16,mid,2*w+(r.id==='armoury'?.6:4.2),.25,len,coal)
      for(let z=z0+2;z<z1;z+=4.6){
        oak.box(0,roof-.22,z,2*w,.36,.32,rust)
        for(const s of [-1,1]){
          oak.box(s*(w-.72),roof-.96,z,.21,2.24,.24,wood,s*.76)
          chain(metal,v(s*(w-.67),roof-.3,z),v(s*(w-.83),h+1.04+rand(),z+.1))
          if(r.id==='armoury'||r.id==='tower'){
            cloth.place(s*(w-.15),0,z,s<0?Math.PI/2:-Math.PI/2)
            banner(cloth,0,h+4.64,0);cloth.place(0,0,0)
          }
        }
      }
    }
    if(r.id==='yard'){
      for(const s of [-1,1]){
        for(const z of [z0+1,z1-2]){
          const x=s*(w+2.65)
          course(x,z,5,5,10,0)
          m.box(x,10,z,5.48,.48,5.48,pale)
          for(let i=-2;i<=2;i++)m.box(x-s*2.45,10.56,z+i,.51,.83,.58,stone())
          oak.pillar(x,10,z,.07,4,wood);banner(cloth,x,13.85,z)
        }
        for(let i=0;i<5;i++){
          m.place(s*(w-.1),0,z0+1.67+i*3.17,-s*Math.PI/2)
          arch(m,0,2.27,1.19,.31,.32,stone)
          m.box(-1.34,1.12,0,.35,2.28,.72,stone())
          m.place(0,0,0)
        }
      }
    }
    if(r.id==='cell'){
      torch(-2.77,z0+1.24)
      torch(-3.53,120.22)
      for(let i=0;i<5;i++){
        const x=r.gate-1.31+i*.44
        metal.rod(v(x,.024,z0+.32),v(x+.57,.08,z0+1.64+rand()),.036,iron)
      }
      chain(metal,v(2,4.79,z0+1),v(-3,4.8,z0+1),1.67)
    }
    m.build(group)
    for(const [b,kind] of [[oak,'oak'],[metal,'forged'],[cloth,'canvas']] as const)
      if(b.xyz.length)b.finish(group,surface(kind),true)
  }
  update(w:World,range=42){
    const c=w.chapter,p=w.player
    this.root.visible=!!c&&!c.woods&&!c.bossStarted
    if(!c||!this.root.visible)return
    const time=c.film?.time??w.time
    this.flame.uniforms.time.value=time
    if(p.z>79)this.cell.animate(time,c.film?.kind==='escape'?time:18)
    this.workshop.update(c.film?.kind==='armour'?time:0,c.equipped,c.club)
    this.key.visible=!c.key
    this.key.position.set(sites.key.x,1.34,sites.key.z)
    this.key.rotation.y=.055*Math.sin(w.time*1.73)
    for(const {room,group} of this.sections)group.visible=room.north<p.z+Math.min(32,range)&&room.south>p.z-range
    for(const [id,door] of this.doors)door.position.y=ground(door.position.z)-6*(c.gates[id]??0)
    const sorted=this.embers.slice().sort((a,b)=>distance(p,a.position)-distance(p,b.position))
    sorted.forEach((g,i)=>{
      g.visible=distance(p,g.position)<range
      const flicker=1+.11*Math.sin(time*13+g.position.z)+.087*Math.sin(21*time+i)
      g.scale.y=g.scale.x*flicker
      if(i<this.lamps.length){
        const l=this.lamps[i];l.position.copy(g.position)
        l.intensity=flicker*19*g.scale.x* Math.min(1,Math.max(0,(12-distance(g.position,p))*.25))
      }
    })
  }
}
