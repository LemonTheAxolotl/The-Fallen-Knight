import * as T from 'three'
import { Batch, chain, color, gold, iron, radialMap, randomStream, rock, surface, v, wood } from '../arena.ts'
import { blast } from './cinematics.ts'
import { clamp } from '../motion.ts'

const shadow=color(0x272327),straw=color(0xc29453),wet=color(0x333c41)
const link=new T.TorusGeometry(1,.14,6,18)
const ring=(b:Batch,x:number,y:number,z:number,r:number)=>b.stamp(link,v(x,y,z),v(r,r,r),iron)

export class Cell {
  private stones:T.Mesh[]=[]
  private sparks:T.Mesh[]=[]
  private dust:T.Sprite[]=[]
  private light=new T.PointLight(0xff8833,0,14)
  private rats:T.Group[]=[]
  private drip=new T.Mesh(new T.SphereGeometry(.012),new T.MeshBasicMaterial({color:0xbddfff}))
  constructor(group:T.Group){
    const rand=randomStream(),timber=new Batch(),steel=new Batch(),bed=new Batch(),dark=new Batch()
    // Shuttered light well, masonry lintel and a barred patch of light.
    const window=new T.Mesh(new T.PlaneGeometry(1.28,1.39),new T.MeshBasicMaterial({color:0xd6eeff}))
    window.rotation.y=-Math.PI/2;window.position.set(3.92,3.04,120.8)
    const moon=new T.PointLight(0x9cccff,29,7,1.8)
    moon.position.set(3.46,3.07,120.8)
    group.add(window,moon,this.light,this.drip)
    for(const s of [-1,1]){
      dark.box(3.83,3.04+s*.77,120.8,.38,.17,1.72,wet)
      dark.box(3.83,3.04,120.8+s*.706,.28,1.52,.16,wet)
    }
    for(let i=-3;i<=3;i++)steel.pillar(3.81,2.3,120.8+i*.19,.037,1.49,iron)
    steel.box(3.77,3.12,120.8,.06,.07,1.5,iron)
    for(let i=0;i<6;i++){
      const z=120.29+i*.193
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute([3.76,3.67,z,3.76,2.4,z+.13,-1.85,0,z+2.1,-1.85,0,z+2.34],3))
      g.setIndex([0,1,2,2,1,3])
      group.add(new T.Mesh(g,new T.MeshBasicMaterial({color:0x99ccff,transparent:true,opacity:.038,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false})))
      const patch=new T.Mesh(new T.PlaneGeometry(2.9,.135),new T.MeshBasicMaterial({transparent:true,opacity:.16,depthWrite:false,color:0x9fcfff,blending:T.AdditiveBlending}))
      patch.rotation.set(-Math.PI/2,0,.35)
      patch.position.set(.025,.011,z+1.31);group.add(patch)
    }
    // Lock plate, iron latch, rivets, broken manacles and anchor points.
    for(const z of [117.09,118.91])steel.pillar(-3.89,0,z,.073,3.1,iron)
    for(const y of [.23,1.21,2.93])steel.box(-3.88,y,118,.12,.13,1.98,iron)
    steel.box(-3.82,1.21,117.39,.17,.37,.39,iron)
    steel.box(-3.7,1.21,117.39,.12,.145,.09,gold)
    steel.box(-3.63,1.21,117.39,.02,.076,.023,shadow)
    for(const s of [-1,1]){
      const x=1+s*.78
      steel.box(x,1.44,123.91,.19,.21,.08,iron)
      chain(steel,v(x,1.45,123.86),v(x+s*.17,.28,123.71),.08)
      ring(steel,x+s*.17,.205,123.71,.091)
      chain(steel,v(x,.045,123.34),v(x+s*.48,.04,122.6),.01)
      ring(steel,x+s*.48,.09,122.6,.089)
    }
    // Slats, ragged straw and a stave bucket.
    for(let i=0;i<7;i++)timber.box(-2.48,.082,120.76+i*.305,1.37,.15,.29,wood)
    for(let i=0;i<570;i++){
      const x=-2.48+(rand()-.5)*1.36,z=121.68+(rand()-.5)*2.1,y=.17+.116*rand()
      bed.box(x,y,z,.012,.012,.21+rand()*.49,straw.clone().multiplyScalar(.35+rand()),.08,rand()*3,.22*(rand()-.5))
    }
    for(let i=0;i<130;i++)bed.box(-2.51+(rand()-.5)*3.4,.009,120.54+(rand()-.5)*4,.01,.008,.29,straw,0,rand()*4)
    timber.pillar(-1.72,0,119.73,.202,.36,wood,1.14,14)
    for(const y of [.055,.279,.36])steel.pillar(-1.72,y,119.73,.214+y*.079,.027,iron,1,14)
    dark.pillar(-1.72,.382,119.73,.212,.009,shadow,1,18)
    ring(steel,-1.72,.369,119.73,.215)
    for(let i=0;i<7;i++){
      let x=rand()*7.6-3.8,y=rand()*3+1
      for(let j=0;j<9;j++){
        const x2=x+(rand()-.5)*.31
        dark.rod(v(x,y,123.971),v(x2,y-.17,123.971),.007,shadow)
        x=x2;y-=.17
      }
    }
    for(let i=0;i<10;i++){
      const x=rand()*8-4,h=.24+rand()**3*1.64
      for(let j=0;j<7;j++)dark.rod(v(x+.026*j,.012,123.984),v(x+.026*j,h*(.34+rand()),123.993),.026,wet,.1)
    }
    for(let i=0;i<12;i++){
      const patch=new T.Mesh(new T.CircleGeometry(1,21),new T.MeshStandardMaterial({color:0x46545d,roughness:.27,metalness:.43,transparent:true,opacity:.4,depthWrite:false}))
      const pts=patch.geometry.attributes.position
      for(let k=1;k<pts.count;k++)pts.setXY(k,pts.getX(k)*(.67+.5*rand()),pts.getY(k)*(.6+.56*rand()))
      patch.rotation.x=-Math.PI/2;patch.position.set(2.54+rand()*.94,.009+i*.0001,116+rand()*5)
      patch.scale.set(.16+rand()*.29,.27+rand()*.54,1);group.add(patch)
    }
    for(const [batch,kind] of [[timber,'oak'],[steel,'forged'],[bed,'canvas'],[dark,'ashlar']] as const)
      batch.finish(group,surface(kind),true)
    for(let i=0;i<3;i++){
      const rat=new T.Group(),b=new Batch(),fur=color(0x514842)
      b.stamp(rock,v(0,.073,0),v(.077,.075,.155),fur)
      b.rod(v(0,.087,.083),v(0,.048,.24),.069,fur,.16)
      for(const x of [-.048,.048])b.stamp(rock,v(x,.137,.113),v(.022,.026,.014),color(0x9b6962))
      b.rod(v(0,.06,-.1),v(.066,.009,-.32),.015,color(0x986f63),.24)
      b.finish(rat,surface('canvas'))
      group.add(rat);this.rats.push(rat)
    }
    // Break the entire plug into individually tumbling stones. End poses
    // depend only on elapsed time, including a direct skip to the rubble.
    for(let j=0;j<9;j++)for(let i=0;i<4;i++){
      const b=new Batch()
      b.box(0,0,0,.746,.382,.64,color(0x766f67).multiplyScalar(.67+.55*rand()))
      const m=b.finish(group,surface('ashlar'),true)
      m.userData={x:-.125+.75*i,y:.2+j*.394,dx:(i<2?-1:1)*(1.66+.71*rand()),dz:.4+rand()*2.58,delay:rand()*.21+j*.026,spin:rand()}
      this.stones.push(m)
    }
    this.light.position.set(1,1.62,113)
    const halo=radialMap()
    const spark=new T.Mesh(new T.OctahedronGeometry(.024),new T.MeshBasicMaterial({color:0xffbc56}))
    for(let i=0;i<92;i++){
      const s=spark.clone()
      s.userData={x:rand()*6-3,y:rand()*7,z:rand()*5}
      this.sparks.push(s);group.add(s)
      if(i<28){
        const d=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xb8aca0,transparent:true,depthWrite:false}))
        this.dust.push(d);group.add(d)
      }
    }
  }
  animate(time:number,age:number){
    this.drip.position.set(2.89,4.6*(1-(time%1)**2),117.42)
    this.rats.forEach((r,i)=>{
      const t=time*1.13+2*i
      r.position.set((i===1?1:-1)*(2.98+.36*Math.cos(t)),0,115.54+1.65*i+1.56*Math.sin(t))
      r.rotation.y=Math.atan2(-.31*Math.sin(t),Math.cos(t))
    })
    const t=age-blast
    this.light.intensity=t<0?0:350*Math.exp(-3*t)*(1+.24*Math.sin(t*26))
    for(const m of this.stones){
      const {x,y,dx,dz,delay,spin}=m.userData
      const a=clamp((t-delay)/.96)
      m.position.set(x+dx*a,Math.max(.16+spin*.135,y+1.93*a-7.8*a*a),112+dz*a)
      m.rotation.set((2.94+.55*spin)*a,(dx+spin*4)*a,(spin-.5)*a)
    }
    this.sparks.forEach((s,i)=>{
      const {x,y,z}=s.userData,a=t-i*.006
      s.visible=a>0&&a<1.36
      if(s.visible)s.position.set(1+x*a,1.44+y*a-6*a*a,112+z*a)
      const d=this.dust[i]
      if(!d)return
      d.visible=a>0&&a<4
      if(!d.visible)return
      d.position.set(1+x*.84,.44+y*.19+a*.29,112.52+z*a*.37)
      d.scale.setScalar(2.72+a*1.3);d.material.opacity=.56*(1-a/4)
    })
  }
}
