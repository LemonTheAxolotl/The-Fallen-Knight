import * as THREE from 'three'
import type { Actor } from './actors.ts'
import type { World } from './world.ts'
import { clamp, smooth } from './motion.ts'
import { T } from './tuning.ts'
import { ground } from './chapter/layout.ts'

const V=THREE.Vector3
const up=new V(0,1,0)
const additive={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}
const noise=(n:number)=>Math.sin(n*123.731+11.13)*Math.cos(n*23.49)

// Vertex colours give the wave a thin hot crest and a softer trailing edge.
function groundLight(){
  const g=new THREE.RingGeometry(.001,1,128,128)
  const pos=g.getAttribute('position'), rgb=[]
  for(let i=0;i<pos.count;i++){
    const r=Math.hypot(pos.getX(i),pos.getY(i))
    const crest=Math.exp(-Math.abs(.96-r)*115)
    const wake=Math.pow(r,9)*clamp((1-r)*26)
    const inner=Math.pow(1-r,3)
    rgb.push(crest+.48*wake+inner,.8*crest+.16*wake+.42*inner,.36*crest+.018*wake+.04*inner)
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  g.rotateX(-Math.PI/2)
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({...additive,vertexColors:true}))
}

// A single reusable set of tapered segments for lightning and fissures.
// The wider amber layer surrounds a nearly white core.
class Veins {
  private geometry=new THREE.CylinderGeometry(.72,1,1,6,1,true)
  core=new THREE.InstancedMesh(this.geometry,new THREE.MeshBasicMaterial({...additive,color:0xffe890}),360)
  glow=new THREE.InstancedMesh(this.geometry,new THREE.MeshBasicMaterial({...additive,color:0xff8507}),360)
  private stamp=new THREE.Object3D()
  private dir=new V()
  private count=0
  constructor(root:THREE.Group){
    this.core.frustumCulled=this.glow.frustumCulled=false
    root.add(this.core,this.glow)
  }
  line(a:THREE.Vector3,b:THREE.Vector3,width:number){
    const s=this.stamp, dir=this.dir.subVectors(b,a)
    s.position.lerpVectors(a,b,.5)
    s.scale.set(width,dir.length()+width,width)
    s.quaternion.setFromUnitVectors(up,dir.normalize())
    s.updateMatrix()
    this.core.setMatrixAt(this.count,s.matrix)
    s.scale.x=s.scale.z=width*3.4
    s.updateMatrix()
    this.glow.setMatrixAt(this.count++,s.matrix)
  }
  finish(alpha:number){
    for(const m of [this.core,this.glow]){
      m.count=this.count
      m.visible=alpha>0 && this.count>0
      m.material.opacity=alpha*(m===this.core?1:.19)
      m.instanceMatrix.needsUpdate=true
    }
    this.count=0
  }
}

export class WrathFx {
  private root=new THREE.Group()
  private arcs=new Veins(this.root)
  private cracks=new Veins(this.root)
  private wave=groundLight()
  private debris=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({color:0x675e50,roughness:.86,emissive:0x935511}),42)
  private stamp=new THREE.Object3D()
  private tip=new V()
  private flare:THREE.Sprite
  constructor(scene:THREE.Scene){
    const data=new Uint8Array(64*64*4)
    for(let i=0;i<4096;i++){
      const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
      data.set([255,255,255,Math.round(255*clamp(1-r)**3)],i*4)
    }
    const map=new THREE.DataTexture(data,64,64)
    map.magFilter=THREE.LinearFilter
    map.needsUpdate=true
    this.flare=new THREE.Sprite(new THREE.SpriteMaterial({...additive,map,color:0xffae26}))
    this.debris.frustumCulled=false
    this.root.add(this.flare,this.wave,this.debris)
    scene.add(this.root)
  }

  draw(w:World,knight:Actor,low:boolean){
    const p=w.player, hit=w.wrathImpact, winding=p.action==='wrath'
    const age=hit?w.time-hit.time:Infinity
    this.root.visible=winding||age<1.65
    if(!this.root.visible)return
    const tip=this.tip
    this.root.position.y=hit?ground(hit.z):0
    if(hit)tip.set(hit.x+2.21*Math.sin(hit.yaw),.09,hit.z+2.21*Math.cos(hit.yaw))
    else knight.tip.getWorldPosition(tip)
    const intensity=winding?smooth(p.progress*2.2):clamp(1-age/.36)
    this.flare.position.copy(tip)
    this.flare.scale.setScalar(winding?1.55:5)
    this.flare.material.opacity=intensity
    // Quantise jitter to simulation time so that pausing freezes the bolts.
    const tick=Math.floor(w.time*22)
    if(intensity>0){
      const n=winding?3:low?5:8
      for(let i=0;i<n;i++){
        const seed=tick*53+i*19, a=i*2.4+noise(seed)
        const sky=i===0
        const reach=sky?.82:winding?.81:2.2+noise(seed+3)
        const end=new V(tip.x+reach*Math.sin(a),sky?8:winding?tip.y-1.25:.06,tip.z+reach*Math.cos(a))
        const steps=sky?22:11, width=(sky?.031:.015)*(winding?.68:1)
        let prev=tip
        for(let j=1;j<=steps;j++){
          const u=j/steps, k=seed+j, f=Math.sin(u*Math.PI)*(sky?.41:.23)
          const point=new V().lerpVectors(tip,end,u)
          point.x+=noise(k)*f
          point.z+=noise(k+83)*f
          point.y+=f*(noise(k-12)+(winding||sky?0:2.8))
          this.arcs.line(prev,point,width*(1-.59*u))
          if(j%5===3){
            const fork=point.clone().add(new V(noise(k)*.44,.25,noise(k+8)*.4))
            this.arcs.line(point,fork,width*.48)
            this.arcs.line(fork,fork.clone().add(new V(.15,.22,-.04)),width*.27)
          }
          prev=point
        }
      }
    }
    this.arcs.finish(intensity)
    this.wave.visible=this.debris.visible=!!hit
    if(!hit){this.cracks.finish(0);return}
    const radius=T.wrath.radius*(1-(1-clamp((age+.024)/.49))**2)
    this.wave.position.set(hit.x,.057,hit.z)
    this.wave.scale.setScalar(radius)
    this.wave.material.opacity=clamp((.56-age)*5)
    for(let i=0;i<14;i++){
      let last=new V(hit.x,.036,hit.z)
      const a=i*Math.PI/7, length=(.75+.23*noise(i))*radius
      for(let j=1;j<=12;j++){
        const d=length*j/12, s=12*i+j, theta=a+.095*noise(s)
        const node=new V(hit.x+Math.sin(theta)*d,.036,hit.z+Math.cos(theta)*d)
        this.cracks.line(last,node,.032*(1-j/14))
        if(j===4||j===8){
          const fork=node.clone().add(new V(.48*Math.sin(a+1),0,.48*Math.cos(a+1)))
          this.cracks.line(node,fork,.012)
          this.cracks.line(fork,fork.clone().add(new V(.38*Math.sin(a),0,.38*Math.cos(a))),.006)
        }
        last=node
      }
    }
    this.cracks.finish(clamp((1.65-age)/1.48))
    const debris=this.debris
    debris.material.emissiveIntensity=clamp(1-age*4)**2
    debris.count=0
    for(let i=0;i<(low?20:42);i++){
      const a=i*2.4, d=(3.2+noise(i)*2.6)*age+.24, y=age*(4.35+noise(i+7)*2.38-7.7*age)
      if(y<0)continue
      const s=this.stamp, r=(.067+.044*noise(i+46))*clamp(y*12)
      s.position.set(hit.x+Math.sin(a)*d,y,hit.z+Math.cos(a)*d)
      s.scale.set(r,r*.56,r*1.46)
      s.rotation.set(a+age*13,age*16,i+age*8)
      s.updateMatrix()
      debris.setMatrixAt(debris.count++,s.matrix)
    }
    debris.instanceMatrix.needsUpdate=true
  }
}
