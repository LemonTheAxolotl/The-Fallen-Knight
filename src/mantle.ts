import * as THREE from 'three'
import { clamp, smooth, wrap } from './motion.ts'

// The embroidered pattern is painted once in the cloth's rest coordinates.
// Keeping repairs and stitching in the same UV field avoids floating decals.
function wovenWool() {
  const w=256,h=512,data=new Uint8Array(w*h*4)
  let seed=20395
  function random(){
    seed=(seed*16807)%2147483647
    return seed/2147483647
  }
  const stroke=(x:number,y:number,u:number,v:number,width:number,dye:number[],density=1)=>{
    const x0=Math.floor(Math.min(x,u)-width),x1=Math.ceil(Math.max(x,u)+width)
    const y0=Math.floor(Math.min(y,v)-width),y1=Math.ceil(Math.max(y,v)+width)
    for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++){
      if(i<0||j<0||i>=w||j>=h)continue
      const t=clamp(((i-x)*(u-x)+(j-y)*(v-y))/((u-x)**2+(v-y)**2))
      const d=Math.hypot(i-x-t*(u-x),j-y-t*(v-y))
      if(d>width)continue
      const opacity=(.57+random()*.43)*density*clamp((width-d)*1.9)
      const index=(i+j*w)*4
      for(let k=0;k<3;k++)data[index+k]+=(dye[k]-data[index+k])*opacity
    }
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const edge=1-.48*smooth((j-362+13*Math.cos(i*.091))/140)
    const nap=(.847+.234*random()+.04*Math.sin(i*3+j*2)+.026*Math.cos(i*.303))
    const lint=Math.sin(i*.027+j*.066)*2.3+Math.cos(i*.147-j*.08)*2.5
    const shade=nap*edge
    data.set([42*shade+lint,94*shade+lint,95*shade+lint,255],4*(j*w+i))
  }
  const thread=[177,147,97], faded=[116,113,81], ink=[25,56,54]
  for(let i=0;i<2;i++){
    const x=i?247:9
    stroke(x,0,x,508,3,ink)
    for(let j=0;j<508;j+=6)stroke(x,j,x,j+3,1.3,faded,.55)
  }
  // A broken circlet with the two missing tips stitched in darker replacement thread.
  for(const s of [-1,1]){
    const x=(u:number)=>128+u*s
    stroke(x(3),113,x(32),116,3.2,thread)
    stroke(x(5),122,x(29),125,1.34,faded)
    for(let j=0;j<11;j++){
      stroke(x(3+j),108,x(2),76+j*2.47,.98,thread,.79)
      stroke(x(16+j*1.66),108+j*.21,x(38),s>0?82+j*.78:92+j*.33,1.2,j<3?faded:thread,.82)
    }
    stroke(x(17),131,x(2),151,1.61,faded)
    stroke(x(41),74,x(41),78,2.2,thread)
  }
  for(const [x,y,len] of [[54,384,42],[193,241,26],[208,402,34]]){
    stroke(x,y,x-6,y+len,2.9,ink)
    for(let j=0;j<len;j+=4)stroke(x-5-6*j/len,y+j,x+4-6*j/len,y+j+1,1.1,faded,.57)
  }
  for(let i=0;i<630;i++){
    const x=random()*w, y=random()*h
    stroke(x,y,x+random()*2,y+random()*21,.8,ink,.39)
  }
  const texture=new THREE.DataTexture(data,w,h)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.magFilter=THREE.LinearFilter
  texture.minFilter=THREE.LinearMipmapLinearFilter
  texture.generateMipmaps=texture.needsUpdate=true
  return texture
}

const cols=36, rows=26
const {sin,cos,min,max}=Math
const knot=(x:number,y:number)=>x+(cols+1)*y
export class Mantle {
  private g=new THREE.BufferGeometry()
  private positions=new THREE.BufferAttribute(new Float32Array((cols+1)*(rows+1)*3),3)
  private yaw=0
  private turn=0
  private drag=0
  private gust=0
  private speed=0
  private point=new THREE.Vector3()
  private vertical=new THREE.Vector3()
  private damp=new THREE.Quaternion()
  private identity=new THREE.Quaternion()
  private trim:number[]=[]
  private body:THREE.Group
  private time=-1
  constructor(body:THREE.Group) {
    this.body=body
    const uv=[],colours=[],indices=[]
    for(let i=0;i<=cols;i++){
      const u=i/cols
      const slit=i===6||i===29?.146:i===23||i===33?.082:0
      this.trim.push(.153*(1-u)+.012*sin(i*9.43)+.028*sin(i*.65)+.011*cos(i*3.81)+slit*.71)
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols, v=j/rows
      uv.push(u,v)
      const shade=(.84+.18*sin(u*31)+.061*sin(53*u))*(.8+.2*smooth(v*5))
      colours.push(shade*.89,shade,shade*.97)
      if(i<cols&&j<rows){
        const a=knot(i,j),b=knot(i+1,j),c=knot(i,j+1),d=knot(i+1,j+1)
        if((i===12||i===30)&&j>23) continue
        indices.push(a,b,c,b,d,c)
      }
    }
    this.positions.setUsage(THREE.DynamicDrawUsage)
    this.g.setAttribute('position',this.positions)
    this.g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3))
    this.g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    this.g.setIndex(indices)
    const cloth=new THREE.Mesh(this.g,new THREE.MeshStandardMaterial({
      map:wovenWool(),roughness:.966,metalness:0,side:THREE.DoubleSide,vertexColors:true
    }))
    cloth.frustumCulled=false
    cloth.receiveShadow=cloth.castShadow=true
    body.add(cloth)
  }
  move(time:number,dt:number,speed:number,tuck:number,yaw:number,spine:THREE.Group,dead:boolean,seated=0) {
    if(this.time<0||time<this.time){
      this.turn=this.drag=this.speed=this.gust=0
      this.yaw=yaw
    }
    this.time=time
    // Low-pass the turn first, then carry it progressively down the cloth.
    // Critically damped velocity prevents the hem snapping back on a stop.
    const rate=dt===0?0:clamp(wrap(yaw-this.yaw)/dt,-8,8)
    this.yaw=yaw
    this.turn+=(rate*.027-this.turn)*(1-Math.exp(-dt*11))
    this.drag+=(this.turn-this.drag)*(1-Math.exp(-dt*6.7))
    this.speed+=(speed-this.speed)*(1-Math.exp(-dt*12))
    this.gust+=(this.speed-this.gust)*(1-Math.exp(-dt*7.8))
    const y=this.body.position.y
    this.vertical.set(0,1,0).applyQuaternion(this.damp.copy(this.body.quaternion).invert())
    for(let j=0;j<=rows;j++){
      const v=j/rows, tail=smooth((v-.39)/.61), lower=smooth((v-.089)/.631)
      const lag=lower*(.48*this.turn+.52*this.drag)*.687
      const wind=(1-tuck)*(dead?0:this.gust)
      const lift=tail*(.203*wind+.114*wind**2)
      const spread=.176+.059*smooth(v*7)+.03*v+.052*tail*wind
      const pulse=sin(v*7.75-time*2.44)+.4*cos(v*11.6-time*3.08)
      const angle=1-smooth(v*2.19)*(1-tuck)
      this.damp.copy(this.identity).slerp(spine.quaternion,angle)
      for(let i=0;i<=cols;i++){
        const u=i/cols, across=u*2-1
        const folds=.019*sin(u*29.7+v*.65+.43*sin(v*4+u*6))+.008*cos(u*54.7-v*3.29)+.009*cos(14*u+v)
        const width=spread*(1-.226*tuck)*(1+.075*wind)
        const x=width*across+v*(.047+.023*pulse)*(1-tuck)+lag+.008*v*sin(11*v+time*.93)
        const hem=(.045+this.trim[i])*smooth((v-.74)/.26)
        const h=.509-.047*(1-across*across)*(1-lower)-
          (v*1.352-hem-lift)*(1-.525*tuck)
        const z=-.18+.061*across*across*(1-lower)-.044*smooth(v*3.62)-
          folds*(.337+.928*smooth(v*4))-.026*tail-.029*tail*pulse-
          wind*(.236*lower+.272*tail+.042*lower*sin(v*8+time*4+u))+.018*lag*across
        this.point.set(x,h,z).applyQuaternion(this.damp)
        if(tuck>.001){
          this.point.x*=1-.16*tuck
        }
        const gap=y+this.point.dot(this.vertical)
        if(gap<.024){
          this.point.addScaledVector(this.vertical,.024-gap)
          this.point.z-=seated*(.024-gap)*.92
        }
        this.positions.setXYZ(knot(i,j),this.point.x,this.point.y,this.point.z)
      }
    }
    this.positions.needsUpdate=true
    this.g.computeVertexNormals()
  }
}
