import * as THREE from 'three'
import { clamp, smooth, wrap } from './motion.ts'
const {sin,cos}=Math
const cols=44, rows=29
const id=(i:number,j:number)=>i+j*(cols+1)

export class WardenCape {
  private g=new THREE.BufferGeometry()
  private pos=new THREE.BufferAttribute(new Float32Array((cols+1)*(rows+1)*3),3)
  private last=-1
  private wind=0
  private swirl=0
  private angle=0
  private lag=0
  private swing=0
  private back=new THREE.Vector3()
  private v=new THREE.Vector3()
  private up=new THREE.Vector3()
  private inverse=new THREE.Quaternion()
  constructor(body:THREE.Group){
    const index:number[]=[],colors:number[]=[],uv:number[]=[]
    const wine=new THREE.Color(0x861d21),soot=new THREE.Color(0x230f13)
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      const shade=wine.clone().lerp(soot,.19+.75*v**4+.15*sin(u*34)+.09*cos(u*51+v)+.049*sin(i*69+j*2.1))
      if((i===1||i===43)&&j<24)shade.setHex(0x904438)
      colors.push(shade.r,shade.g,shade.b)
      uv.push(u,v)
      const gap=(i===5&&j>=23)||(i===16&&j>=19)||(i===18&&j>=25)||(i===28&&j>=24)||(i===36&&j>=21)
      if(i===cols||j===rows||gap)continue
      const a=id(i,j),b=a+1,c=a+cols+1
      index.push(a,b,c,b,c+1,c)
    }
    this.g.setIndex(index)
    this.g.setAttribute('position',this.pos.setUsage(THREE.DynamicDrawUsage))
    this.g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    this.g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    const weave=new Uint8Array(128*128*4)
    for(let i=0;i<128*128;i++){
      const x=i%128,y=i>>7
      const dye=205+21*sin(i*41.71)+14*cos(x*Math.PI)*cos(y*Math.PI)
        +10*sin(x*.491+sin(y*.245))+9*cos(y*.343+sin(x*.196))
      weave.set([dye,dye,dye,255],i*4)
    }
    const bump=new THREE.DataTexture(weave,128,128)
    bump.wrapS=bump.wrapT=THREE.RepeatWrapping
    bump.magFilter=THREE.LinearFilter;bump.minFilter=THREE.LinearMipmapLinearFilter
    bump.repeat.set(3,5);bump.generateMipmaps=bump.needsUpdate=true
    const mesh=new THREE.Mesh(this.g,new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.94,side:THREE.DoubleSide,map:bump,bumpMap:bump,bumpScale:.0025
    }))
    mesh.frustumCulled=false
    mesh.receiveShadow=mesh.castShadow=true
    body.add(mesh)
  }

  update(time:number,dt:number,speed:number,yaw:number,body:THREE.Group,spine:THREE.Group,fall:number){
    // Follow the shoulder line exactly at the pins. Let progressively lower
    // folds lag behind both torso rotation and travel, then hang under gravity.
    const angle=yaw+spine.rotation.y
    if(time<this.last||this.last<0){
      this.wind=this.swirl=this.lag=this.swing=0
      this.angle=angle
    }
    this.last=time
    const rate=dt>0?clamp(wrap(angle-this.angle)/dt,-10,10):0
    this.angle=angle
    this.swirl+=(rate*.039-this.swirl)*(1-Math.exp(-dt*9))
    this.lag+=(this.swirl-this.lag)*(1-Math.exp(-dt*5))
    this.wind+=(speed-this.wind)*(1-Math.exp(-dt*6))
    this.swing+=(this.wind-this.swing)*(1-Math.exp(-dt*5))
    this.up.set(0,1,0).applyQuaternion(this.inverse.copy(body.quaternion).invert())
    for(let i=0;i<=cols;i++){
      const u=i/cols,x=2*u-1
      const fray=.021*sin(47*i)+.027*cos(4.62*i)+.048*sin(.45*i)+.14*x*x+.042*x
        +([6,16,27,37].includes(i)?.109:0)
      for(let j=0;j<=rows;j++){
        const v=j/rows,loose=smooth((v-.24)/.4),hem=smooth((v-.67)/.33)
        const folds=.043*sin(u*35+v*.94)+.017*sin(u*76-v*1.29)+.035*cos(u*16.3+v*1.4)
        const lift=this.swing*.22+Math.abs(this.lag)*.29+Math.max(0,spine.rotation.x)*.103
        // Wrap the upper cloth in the rib cage's own space through a deep
        // forward bend. Release the skirt below the waist into pelvis space.
        this.back.set(x*(.267+.23*v),.56-.047*x*x-1.22*v,
          -.21-.101*smooth(v/.14)+.081*x*x-folds*(.2+.66*smooth(v/.11)))
          .applyQuaternion(spine.quaternion).add(spine.position)
        this.v.set(
          x*(.347+v*.113)+this.lag*v+.037*v*sin(v*6-3*time),
          .552-v*1.248+hem*(fray+lift)+.028*x*x+fall*.38*v,
          -.322-.139*v-folds-this.wind*.26*loose-this.swing*.27*hem
            +.045*v*sin(5*v-2.42*time+u*4)-.21*Math.max(0,spine.rotation.x)*v+.17*fall*v)
        this.v.lerp(this.back,1-loose)
        const clearance=body.position.y+this.v.dot(this.up)
        if(clearance<.022)this.v.addScaledVector(this.up,.022-clearance)
        this.pos.setXYZ(id(i,j),this.v.x,this.v.y,this.v.z)
      }
    }
    this.pos.needsUpdate=true
    this.g.computeVertexNormals()
  }
}
