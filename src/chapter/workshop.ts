import * as T from 'three'
import { Batch, color, wood, iron, gold, surface, v, rock, radialMap } from '../arena.ts'
import { Actor } from '../actors.ts'
import { harness } from '../finishes.ts'
import { shield, helmet, torso, sword } from '../guard.ts'
import { cudgel } from './prisoner.ts'
import { sites, type Block } from './layout.ts'

const soot=color(0x332720),tin=color(0xa1a6a5)
export function furniture(o:Block,oak:Batch,metal:Batch){
  const {x,z,w,d,kind}=o
  if(kind==='barrel'){
    for(const zz of [z-.47,z+.47]){
      oak.pillar(x,0,zz,.367,.56,wood,1.16,14)
      oak.pillar(x,.56,zz,.426,.56,wood,.86,14)
      for(const h of [.07,.3,.78,1.01])metal.pillar(x,h,zz,.444-.139*Math.abs(h-.53),.064,iron,1,14)
      metal.pillar(x+.09,1.11,zz,.055,.037,iron)
    }
  }
  if(kind==='stand'){
    oak.box(x,.083,z,w,.161,d,wood)
    oak.box(x,1,z-.22,.1,1.72,.1,soot)
    oak.box(x,1.77,z-.08,.1,.09,.31,soot)
    oak.box(x,1.53,z-.22,.74,.086,.11,wood)
    for(const s of [-1,1]){
      oak.box(x+s*.69,.75,z-.12,.077,1.32,.071,wood)
      metal.box(x+s*.69,1.41,z-.05,.22,.051,.13,iron)
      metal.box(x+s*.69,1.41,z+.02,.046,.11,.05,gold)
    }
    metal.box(x,.105,z+d/2,.63,.13,.024,gold)
  }
  if(kind==='bench'||kind==='shelf'){
    const shelf=kind==='shelf',h=shelf?2.56:.83
    for(const s of [-1,1])for(const u of [-1,1])
      oak.box(x+s*w*.44,h*.5,z+u*d*.43,.102,h,.107,soot)
    for(const y of shelf?[.18,.94,1.7,2.46]:[.82]){
      oak.box(x,y,z,w,.101,d,wood)
      if(shelf)for(let j=0;j<8;j++){
        const a=z-d*.4+j*.67
        if(j%3)oak.box(x,y+.26,a,.65,.41,.56,j%2?wood:soot)
        else{
          oak.pillar(x,y+.05,a,.17,.28,tin,1.28)
          oak.pillar(x,y+.33,a,.22,.16,tin,.34)
          oak.pillar(x,y+.49,a,.072,.065,soot)
        }
      }
    }
    if(o.area==='armoury'){
      metal.box(x,1,z,.41,.26,.37,iron)
      metal.box(x,1.17,z,.74,.106,.36,tin)
      metal.rod(v(x-.37,1.157,z),v(x-.66,1.13,z),.13,iron,.12)
      oak.rod(v(x+.49,.916,z+.28),v(x+1,.93,z-.09),.042,wood)
      metal.box(x+.97,.98,z-.09,.166,.17,.32,iron,0,.5)
      for(let i=0;i<5;i++)metal.box(x-1,.926+.1*Math.floor(i/3),z-.25+(i%3)*.19,.41,.1,.158,tin)
    }else if(x>0){
      oak.box(x,.91,z,.41,.097,.51,soot)
      oak.pillar(x,.941,z,.04,.82,wood)
      metal.rod(v(x,1.678,z),v(x,1.678,z+.427),.029,iron)
      metal.pillar(x,1.648,z+.427,.039,.071,gold)
    }
  }
}
export class Workshop {
  private rack=new Actor(false)
  private club=new T.Group()
  private crest:T.Sprite
  constructor(armour:T.Group,storage:T.Group){
    const mat=harness()
    const {stand,club}=sites
    armour.add(this.rack.root)
    this.rack.root.position.set(stand.x,.166,stand.z)
    this.rack.elevation=.166
    this.rack.displayArmour(0)
    this.crest=new T.Sprite(new T.SpriteMaterial({map:radialMap(),color:0xffac42,transparent:true,opacity:.59,depthWrite:false,blending:T.AdditiveBlending}))
    this.crest.position.set(stand.x,1.47,stand.z-.43);this.crest.scale.setScalar(3.94);armour.add(this.crest)
    const lamp=new T.PointLight(0xffc37b,18,6)
    lamp.position.set(stand.x-1.29,2.41,stand.z+1.04);armour.add(lamp)
    cudgel().mesh(mat,this.club)
    this.club.rotation.z=-Math.PI/2;this.club.position.set(club.x,.932,club.z)
    storage.add(this.club)
    for(const group of [storage,armour]){
      const b=new Batch()
      for(const s of [-1,1]){
        const x=group===storage?(s<0?-2.47:5.09):stand.x+1.75*s,z=group===storage?(s<0?96.36:93.65):stand.z
        const y=group===storage?.89:0
        b.pillar(x,y,z,.156,.068,iron)
        b.pillar(x,y+.411,z,.178,.154,iron,.17)
        for(let i=0;i<6;i++)b.pillar(x+.133*Math.sin(i*1.047),y+.04,z+.133*Math.cos(i*1.047),.012,.39,iron)
        const glass=new T.Mesh(new T.CylinderGeometry(.106,.109,.359,8),new T.MeshBasicMaterial({color:0xffdb85}))
        glass.position.set(x,y+.23,z)
      const glow=this.crest.clone();glow.scale.setScalar(1.8);glow.position.copy(glass.position)
        group.add(glass,glow)
      }
      b.finish(group,surface('forged'))
    }
    for(const x of [-5.32,5.28]){
      const model=new T.Group()
      model.position.set(x,0,81.05)
      armour.add(model)
      const b=new Batch()
      b.pillar(0,0,0,.32,.1,iron)
      b.pillar(0,0,0,.056,1.69,wood)
      b.box(0,1.37,0,.76,.07,.12,wood)
      b.finish(model,surface('oak'))
      torso().mesh(mat,model).position.y=.913
      helmet().mesh(mat,model).position.y=1.64
      shield().mesh(mat,model).position.set(.48,.78,.11)
      const blade=sword().mesh(mat,model)
      blade.position.set(-.51,1.55,0);blade.rotation.z=Math.PI
    }
    const sacks=new Batch()
    for(let i=0;i<5;i++)sacks.stamp(rock,v(-5.36,.18,91.24+i*.294),v(.32,.26,.29),color(0xb09567))
    sacks.finish(storage,surface('canvas'))
  }
  update(time:number,equipped:boolean,club:boolean){
    this.club.visible=!club&&!equipped
    this.rack.root.visible=this.crest.visible=!equipped
    if(!equipped)this.rack.displayArmour(time)
  }
}
