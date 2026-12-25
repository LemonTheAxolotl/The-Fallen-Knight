import * as T from 'three'
import { paving } from './paving.ts'
import { dummy as dummySite, bell as bellSite } from './motion.ts'

const PI = Math.PI, TAU = 2*PI
// Keep torches, chains and banners beyond the playable 12 m half-extent.
// The low curb below them keeps an elevated wall camera clear of the trim.
const wallPlane=12.95
const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const color = (hex:number) => new T.Color(hex)
function randomStream() {
  let s = 0x62482
  return () => ((s=Math.imul(s,1664525)+1013904223)>>>0)/4294967296
}

// Bake each set of like materials into one draw. The geometry is deliberately
// unindexed so every facet can keep its own normal, even on small castings.
const cube = new T.BoxGeometry()
const rock = new T.DodecahedronGeometry()
const shard = new T.OctahedronGeometry()
const link = new T.TorusGeometry(1,.19,4,8)
const molds = new Map<string,T.CylinderGeometry>()
class Batch {
  xyz:number[] = []
  rgb:number[] = []
  frame = new T.Matrix4()
  image = new T.Matrix4()
  p = v()
  place(x:number,y:number,z:number,yaw=0) {
    this.frame.makeRotationY(yaw).setPosition(x,y,z)
  }
  world(x:number,y:number,z:number) {
    return v(x,y,z).applyMatrix4(this.frame)
  }
  stamp(shape:T.BufferGeometry, at:T.Vector3, size:T.Vector3, c:T.Color,
        rotation=new T.Quaternion()) {
    const m = this.image.compose(at,rotation,size).premultiply(this.frame)
    const pos = shape.getAttribute('position'), index=shape.getIndex()
    for (let i=0;i<(index?.count ?? pos.count);i++) {
      const p = this.p.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(m)
      this.xyz.push(p.x,p.y,p.z)
      this.rgb.push(c.r,c.g,c.b)
    }
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:T.Color,rz=0,ry=0,rx=0) {
    this.stamp(cube,v(x,y,z),v(w,h,d),c,new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)))
  }
  rod(a:T.Vector3,b:T.Vector3,r:number,c:T.Color,taper=1,n=8) {
    const key=n+'_'+taper
    let mold=molds.get(key)
    if (!mold) {
      mold = new T.CylinderGeometry(taper,1,1,n)
      molds.set(key,mold)
    }
    const axis=b.clone().sub(a)
    this.stamp(mold,a.clone().lerp(b,.5),v(r,axis.length(),r),c,
      new T.Quaternion().setFromUnitVectors(v(0,1,0),axis.normalize()))
  }
  pillar(x:number,y:number,z:number,r:number,h:number,c:T.Color,taper=1,n=8) {
    this.rod(v(x,y,z),v(x,y+h,z),r,c,taper,n)
  }
  tri(a:T.Vector3,b:T.Vector3,d:T.Vector3,c:T.Color) {
    for(const q of [a,b,d]) {
      this.p.copy(q).applyMatrix4(this.frame)
      this.xyz.push(this.p.x,this.p.y,this.p.z)
      this.rgb.push(c.r,c.g,c.b)
    }
  }
  quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:T.Color) {
    this.tri(a,b,d,tint); this.tri(b,c,d,tint)
  }
  finish(parent:T.Object3D, material:T.Material, cast=false, receive=true) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb,3))
    geo.computeVertexNormals()
    if(material instanceof T.MeshStandardMaterial && material.map){
      // Project in object space, using the largest face normal for the seam.
      // The UVs stay attached to a bell or dummy when its pivot moves.
      const uv=new Float32Array(this.xyz.length/3*2), normal=geo.getAttribute('normal')
      for(let i=0;i<normal.count;i++){
        const ax=Math.abs(normal.getX(i)), ay=Math.abs(normal.getY(i)), az=Math.abs(normal.getZ(i))
        uv[2*i]=this.xyz[i*3+(ax>ay&&ax>az?2:0)]
        uv[2*i+1]=this.xyz[i*3+(ay>ax&&ay>az?2:1)]
      }
      geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    }
    const mesh = new T.Mesh(geo,material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    parent.add(mesh)
    return mesh
  }
}

const iron=color(0x55585c), wood=color(0x76563b), brass=color(0x996f41), gold=color(0xc49a63)
type Finish='ashlar'|'oak'|'forged'|'bronze'|'canvas'
const surfaces=new Map<Finish,T.MeshStandardMaterial>()
let compactTiles=false

// Periodic, multiscale noise for stone pits, mineral stains, oak growth rings
// and woven fibres. Build the albedo, roughness and tangent normals together.
function surface(kind:Finish){
  const cached=surfaces.get(kind)
  if(cached)return cached
  const rand=randomStream(), n=(kind==='ashlar'?512:256)/(compactTiles?2:1)
  const paint=new Uint8ClampedArray(n*n*4), relief=new Float32Array(n*n)
  const normal=new Uint8ClampedArray(n*n*4)
  const table=Float32Array.from({length:256*256},()=>rand()-.5)
  const noise=(u:number,w:number,s:number,height=s)=>{
    const x=u*s,y=w*height, xi=Math.floor(x),yi=Math.floor(y),a=x-xi,b=y-yi
    const grid=(i:number,j:number)=>table[(i&(s-1))+256*(j&(height-1))]
    return (grid(xi,yi)*(1-a)+grid(xi+1,yi)*a)*(1-b)+(grid(xi,yi+1)*(1-a)+grid(xi+1,yi+1)*a)*b
  }
  for(let i=0;i<n*n;i++){
    const u=i%n/n,w=(i-i%n)/(n*n)
    const veil=noise(u,w,8), blot=noise(u,w,32),grit=noise(u,w,128),fine=rand()-.5
    const variation=veil*.51+blot*.41+grit*.32+fine*.29
    let gray=.75+variation, height=variation, stain=0
    if(kind==='ashlar'){
      const vein=noise(u,w,64,4),pits=Math.max(0,grit+fine*.56-.24)
      gray+=vein*.29-pits*.85
      height=blot*.74+grit*.42+fine*.23-pits*.64
      stain=Math.max(0,.105-vein-veil*.8)*.45
    }else if(kind==='oak'){
      const grain=noise(u+veil*.02+blot*.005,w,128,4)
      const growth=Math.cos(u*TAU*38+veil*3.5+blot*1.67)
      gray=.77+variation*.64+grain*.53+growth*.081
      height=grain*.68+growth*.084+fine*.125
    }else if(kind==='canvas'){
      const weave=((i+(i>>8))%2)-.5
      gray+=weave*.18
      height=weave*.3+variation*.53
    }else{
      height=grit*.18+fine*.22
      gray=.8+variation*.74
      if(kind==='bronze')stain=Math.max(0,variation-.14)*2.3
    }
    paint.set([255*(gray-stain*.85),255*(gray-stain*.095),255*(gray+stain*.035),255],i*4)
    relief[i]=height
  }
  for(let i=0;i<n*n;i++){
    const dx=relief[i]-relief[(i+1)%(n*n)],dy=relief[i]-relief[(i+n)%(n*n)]
    const s=kind==='ashlar'?1.19:.76
    const iz=127/Math.hypot(dx*s,dy*s,1)
    normal.set([128+dx*iz*s,128+dy*iz*s,128+iz,255],i*4)
  }
  function tile(pixels:Uint8ClampedArray){
    const t=new T.DataTexture(new Uint8Array(pixels.buffer),n,n)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter; t.minFilter=T.LinearMipMapLinearFilter
    t.generateMipmaps=true; t.needsUpdate=true
    t.repeat.setScalar(kind==='ashlar'?.37:kind==='canvas'?1.87:.97)
    return t
  }
  const map=tile(paint), steel=kind==='forged', bronze=kind==='bronze'
  const material=new T.MeshStandardMaterial({
    vertexColors:true,map,normalMap:tile(normal),side:T.DoubleSide,
    roughnessMap:kind==='oak'?null:map,roughness:steel?.67:bronze?.54:kind==='canvas'?1:.96,
    metalness:steel?.87:bronze?.84:0
  })
  surfaces.set(kind,material)
  return material
}

// A turned casting with a hollow skirt, raised moulding and verdigris in the
// undercuts. Normals are smoothed circumferentially by a lathed mesh.
function castBell(parent:T.Object3D, small=false){
  const profile=[
    [.08,-.11],[.22,-.12],[.36,-.17],[.42,-.24],[.44,-.27],[.44,-.3],[.42,-.31],
    [.42,-.335],[.445,-.34],[.45,-.36],[.434,-.368],[.468,-.62],[.51,-.79],
    [.55,-.89],[.582,-.91],[.6,-.93],[.59,-.94],[.63,-.99],[.72,-1.045],
    [.743,-1.076],[.74,-1.11],[.68,-1.135],[.63,-1.09],[.49,-.92],[.37,-.44],[0,-.37]
  ]
  const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)).reverse(),48)
  const patina=color(0x497767),deep=color(0x36261c),rim=color(small?0xf1c378:0xbc8c55)
  const colors:number[]=[],rand=randomStream()
  for(let i=0;i<geo.attributes.position.count;i++){
    const j=profile.length-1-i%profile.length
    const edge=[4,9,14,18,19,20,21].includes(j)
    const c=(edge?rim:j>=22?deep:brass).clone()
    c.lerp(patina,[6,7,10,16].includes(j)?.8:rand()*.19)
    c.multiplyScalar((small?1.48:.75)*(.81+rand()*.29))
    colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const root=new T.Group(), bell=new T.Mesh(geo,surface('bronze'))
  bell.castShadow=true; bell.receiveShadow=true
  parent.add(root);root.add(bell)
  const b=new Batch()
  b.box(0,-.085,0,.28,.15,.2,iron)
  b.rod(v(-.25,-.05,0),v(.25,-.05,0),.057,iron)
  for(const s of [-1,1]) b.rod(v(.18*s,-.08,0),v(.29*s,-.2,0),.039,iron)
  b.finish(root,surface('forged'),true)
  const cl=new Batch()
  cl.pillar(0,-1.32,0,.035,1.1,iron)
  cl.stamp(rock,v(0,-1.2,0),v(.098,.138,.098),brass)
  const clapper=cl.finish(root,surface('forged'),true)
  return {root,clapper}
}

function crown(b:Batch,x:number,y:number,z:number,s:number) {
  const p=(a:number,h:number) => v(x+a*s,y+h*s,z)
  b.quad(p(-.45,-.28),p(.45,-.28),p(.46,-.17),p(-.46,-.17),gold)
  b.tri(p(-.46,-.11),p(-.12,-.11),p(-.59,.33),gold)
  b.tri(p(-.22,.08),p(-.05,-.11),p(.14,.51),gold)
  b.tri(p(.08,-.11),p(.46,-.11),p(.59,.33),gold)
}

function chain(b:Batch, a:T.Vector3, end:T.Vector3, sag=0) {
  const n = Math.ceil((a.distanceTo(end)+sag)/.18)
  const point = (t:number) => {
    const p = a.clone().lerp(end,t)
    p.y-=4*sag*t*(1-t)
    return p
  }
  for(let i=0;i<n;i++) {
    const p=point(i/n),q=point((i+1)/n)
    const rot = new T.Quaternion().setFromUnitVectors(v(0,1,0),q.clone().sub(p).normalize())
    if (i%2) rot.multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),1.2))
    b.stamp(link,p.lerp(q,.5),v(.082,.12,.082),iron,rot)
  }
}

function arch(b:Batch,x:number,y:number,r:number,w:number,depth:number,
              stone:()=>T.Color,n=15,gap=0) {
  for(let i=gap;i<n;i++) {
    const a = i*PI/n+.006, d = (i+1)*PI/n-.006
    const key=i===(n-1)/2, t = key ? r-.09 : r, u=key ? r+w+.12 : r+w
    const face = depth + (key?.12:0)
    const p=(angle:number,radius:number,z=face) => v(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius,z)
    const c=stone()
    b.quad(p(a,t),p(a,u),p(d,u),p(d,t),c)
    b.quad(p(a,t,-.6),p(a,t),p(d,t),p(d,t,-.6),c)
    b.quad(p(d,u,-.6),p(d,u),p(a,u),p(a,u,-.6),c)
    b.quad(p(a,t,-.6),p(a,u,-.6),p(a,u),p(a,t),c)
    b.quad(p(d,t),p(d,u),p(d,u,-.6),p(d,t,-.6),c)
  }
}

function banner(b:Batch,x:number,y:number,z:number) {
  const cloth=color(0x682825), hem=color(0x91684c)
  b.rod(v(x-.81,y,z),v(x+.81,y,z),.05,iron)
  for(const sign of [-1,1]) b.stamp(rock,v(x+.83*sign,y,z),v(.095,.095,.095),hem)
  const p=(i:number,h:number)=>v(x+(i-4)*.15,y-h,z+.045*Math.sin(i*2.5)+.075*h)
  for(let i=0;i<8;i++) {
    const edge=(j:number)=>2.35-.14*Math.abs(j-4)-(j===7?.26:0)
    b.quad(p(i,0),p(i,edge(i)),p(i+1,edge(i+1)),p(i+1,0),cloth)
    if(i===0||i===7) {
      const a=i===0?.28:7.52
      b.quad(p(a,0).add(v(0,0,.03)),p(a,1.72).add(v(0,0,.03)),
        p(a+.21,1.72).add(v(0,0,.03)),p(a+.21,0).add(v(0,0,.03)),hem)
    }
  }
  crown(b,x,y-1,z+.17,.77)
}

// Reuse a single indexed stone for repeated merlons, slates and buttress
// courses. Individually chipped faces and arch wedges stay in the static batch.
class Masonry extends Batch {
  private blocks:{matrix:T.Matrix4, tint:T.Color}[]=[]
  override box(x:number,y:number,z:number,w:number,h:number,d:number,tint:T.Color,rz=0,ry=0,rx=0){
    const q=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
    const matrix=new T.Matrix4().compose(v(x,y,z),q,v(w,h,d)).premultiply(this.frame)
    this.blocks.push({matrix,tint})
  }
  build(scene:T.Object3D){
    const stone=surface('ashlar')
    this.finish(scene,stone,true)
    const mat=stone.clone()
    mat.vertexColors=false
    // Preserve the mortar-side texture scale across different block sizes.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 pBlock=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 aBlock=abs(mat3(instanceMatrix)*normal);
        vec2 face=aBlock.x>max(aBlock.y,aBlock.z)?pBlock.zy:
          (aBlock.y>aBlock.z?pBlock.xz:pBlock.xy);
        vMapUv=vNormalMapUv=vRoughnessMapUv=(mapTransform*vec3(face,1.)).xy;
      `)
    }
    const stones=new T.InstancedMesh(cube,mat,this.blocks.length)
    stones.name='Coursed masonry and roof slates'
    this.blocks.forEach(({matrix,tint},i)=>{
      stones.setMatrixAt(i,matrix)
      stones.setColorAt(i,tint)
    })
    stones.receiveShadow=stones.castShadow=true
    scene.add(stones)
  }
}

function fortress(scene:T.Scene,rand:()=>number,flames:T.Vector3[]){
  let b=new Masonry(), timber=new Batch(), steel=new Batch(),cloth=new Batch(),glow=new Batch()
  const rear=new T.Group()
  scene.add(rear)
  const mortar=color(0x47453f), shadow=color(0x19191b), slate=color(0x4b5358)
  const stone=()=>color(0x83817c).lerp(color(0x635d53),rand()*.77).multiplyScalar(.64+.55*rand())
  const trim=()=>color(0xaaa292).multiplyScalar(.63+.36*rand())
  const rivet=(x:number,y:number,z:number,r=.038)=>{
    steel.stamp(shard,v(x,y,z),v(r,r,r*.61),color(0x949598))
  }
  function block(x:number,y:number,z:number,w:number,h:number,c:T.Color){
    const r=.011+rand()*.018, bevel=c.clone().multiplyScalar(.94)
    const a=v(x-w/2,y-h/2+rand()*.023-.01,z),d=v(x+w/2,y-h/2+rand()*.023-.01,z)
    const e=v(x+w/2,y+h/2+rand()*.023-.01,z),f=v(x-w/2,y+h/2+rand()*.023-.01,z)
    const front=z+.013+rand()*.037
    const inset=(p:T.Vector3)=>v(p.x+Math.sign(x-p.x)*r,p.y+Math.sign(y-p.y)*r,front+rand()*.015)
    const aa=inset(a),dd=inset(d),ee=inset(e),ff=inset(f)
    b.quad(aa,dd,ee,ff,c)
    b.quad(a,d,dd,aa,bevel);b.quad(d,e,ee,dd,bevel)
    b.quad(e,f,ff,ee,c);b.quad(f,a,aa,ff,bevel)
  }
  function course(lo:number,hi:number,y:number,h:number,z:number,size:number,shade=1) {
    while(hi-lo>.07){
      let w=Math.min(size*(.72+rand()*.64),hi-lo)
      if(hi-lo-w<size*.45)w=hi-lo
      const tint=stone().multiplyScalar(shade*(.56+.44*Math.min(1,y*.83)))
      if(y<1.5&&rand()<.38)tint.lerp(color(0x41482a),.26)
      if(w>.57&&h>.277&&rand()<.18){
        block(lo+w*.5,y+h*.25,z,w-.006,h*.5,tint)
        block(lo+w*.5,y-h*.25,z,w-.006,h*.5,tint.clone().multiplyScalar(.73))
      }else block(lo+w*.5,y,z,w-.006,h-.002,tint)
      lo+=w
    }
  }
  function wall(lo:number,hi:number,h:number,z:number,count:number){
    b.box((lo+hi)/2,h/2,z-.41,hi-lo,h,.82,mortar)
    for(let j=0;j<count;j++)course(lo,hi,(j+.5)*h/count,h/count,z,.74,j===count-1?.64:1)
  }
  function torch(x:number,y:number,z:number){
    steel.box(x,y-.45,z,.155,.54,.11,iron)
    steel.rod(v(x,y-.64,z),v(x,y-.38,z+.39),.04,iron)
    steel.rod(v(x,y-.34,z),v(x,y-.34,z+.39),.028,iron)
    for(const d of [-.27,-.59])rivet(x,y+d,z+.07)
    steel.pillar(x,y-.41,z+.4,.083,.21,iron,1.53,9)
    for(let j=0;j<8;j++){
      const a=j*TAU/8
      const at=(r:number,h:number)=>v(x+r*Math.cos(a),y+h,z+.4+r*Math.sin(a))
      steel.rod(at(.094,-.39),at(.17,-.075),.016,iron,1,5)
      timber.rod(at(.047,-.31),at(.115,-.092+rand()*.1),.041,color(0x422215),.81,6)
    }
    steel.pillar(x,y-.151,z+.4,.165,.046,iron)
    flames.push(b.world(x,y,z+.4))
  }
  function buttress(x:number,h:number,width:number){
    wall(x-width*.5,x+width*.5,h,.235,Math.round(h/.355))
    for(const sign of [-1,1]) {
      const px=x+sign*width*.5
      for(let i=0;i<h-.28;i+=.35)b.box(px,i+.175,-.25,.085,.342,1.09,stone())
    }
    b.box(x,.38,-.11,width+.37,.48,1.21,stone())
    b.box(x,.7,-.12,width+.23,.16,1.08,trim())
    b.box(x,h,-.22,width+.32,.165,1.38,trim())
  }
  // Roof slates are laid in overlapping runs on top of rough-sawn rafters.
  function roof(lo:number,hi:number,h:number){
    timber.box((lo+hi)/2,h-.083,.52,hi-lo+.18,.242,.34,wood)
    timber.box((lo+hi)/2,h+.362,-.414,hi-lo+.18,.121,2.61,wood,0,0,.35)
    for(let x=lo+.22;x<hi-.1;x+=.74){
      timber.box(x,h+.25,-.34,.134,.125,2.52,wood,0,0,.35)
      if(x<lo+.6||x>hi-.85)timber.rod(v(x,h-.83,-.14),v(x,h-.06,.51),.135,wood,1,4)
    }
    for(let j=0;j<7;j++){
      for(let x=lo-.17;x<hi;x+=.48){
        const s=slate.clone().multiplyScalar(.69+rand()*.54)
        b.box(x+.21,h+.084+j*.125,.7-.342*j,.472,.071,.422,s,0,0,.24+rand()*.038)
      }
    }
  }
  // Each bay has an independent history. Only the row over the gate retains
  // a symmetrical outline. Open cells have real reveals and dark interiors.
  function bay(x:number,w:number,h:number,type:string){
    const lo=x-w/2,hi=x+w/2
    const open=type!=='plain'&&type!=='gallery',repaired=type==='brace'
    const r=type==='cell'?.71:type==='post'?1.22:.97
    const sy=type==='cell'?1.86:1.97+rand()*.32
    const z=-.53
    if(open){
      b.box(x,h/2,-1.91,w,h,.15,shadow)
      for(const d of [-1,1]) b.box(x+d*(r+.085),sy/2,-1.22,.17,sy,1.55,stone())
      b.box(x,.05,-1.15,r*2,.14,1.36,stone())
      b.box(x,sy+r+.23,-1.13,r*2,.34,1.53,mortar)
      const rows=Math.round(h/.32),hh=h/rows
      for(let j=0;j<rows;j++){
        const y=(j+.5)*hh
        const gap=y<=sy?r:y<sy+r?Math.sqrt(r*r-(y-sy)**2):0
        if(gap>.05){
          for(const sign of [-1,1]){
            const span=w*.5-gap
            b.box(x+sign*(gap+span*.5),y,z-.35,span,hh,.7,mortar)
            course(x+sign*(gap+span*.5)-span*.5,x+sign*(gap+span*.5)+span*.5,y,hh,z,.65)
          }
        }else{
          b.box(x,y,z-.38,w,hh,.76,mortar)
          course(lo,hi,y,hh,z,.7)
        }
      }
      for(const sign of [-1,1]){
        const px=x+sign*(r+.147)
        for(let i=0;i<6;i++){
          b.box(px,sy/6*(i+.5),-.61,.307,sy/6-.013,.84,stone())
          block(px,sy/6*(i+.5),-.19,.309,sy/6-.008,trim())
        }
        b.box(px,sy-.095,-.46,.43,.157,.776,trim())
      }
      arch(b,x,sy,r,.32,-.11,trim,13,repaired?3:0)
      if(type==='cell'){
        const sill=.92+rand()*.23
        for(let j=-3;j<=3;j++){
          const top=sy+Math.sqrt(r*r-(j*.207)**2)
          steel.box(x+j*.207,top/2,-.73,.053,top,.07,iron)
        }
        for(const y of [sill+.28,sy-.13])steel.box(x,y,-.68,r*2,.068,.062,iron)
        for(let j=0;j<4;j++)course(x-r,x+r,sill*(j+.5)/4,sill/4,-.51,.51)
        b.box(x,sill,-.44,1.58,.15,.64,stone())
      }else if(type==='bricked'){
        for(let j=0;j<17;j++){
          const y=.19*(j+.5),span=Math.sqrt(Math.max(0,r*r-Math.max(0,y-sy)**2))
          course(x-span,x+span,y,.19,-.467,.4,.71)
        }
        b.box(x,sy/2,-.59,2*r,sy,.16,mortar)
      }else if(repaired){
        for(let j=-4;j<=4;j++){
          const top=sy+Math.sqrt(r*r-(j*.208)**2)+rand()*.14
          timber.box(x+j*.21,top/2,-.58,.199,top,.107,wood.clone().multiplyScalar(.57+rand()*.5),.016*(rand()-.5))
        }
        for(const ang of [-.26,.61,.054]){
          const y=ang<0?.61:ang>.5?1.49:2.4
          timber.box(x,y,.04,2.68,.19,.15,wood,ang)
          for(const sign of [-1,1])rivet(x+sign*1.12,y+sign*1.12*Math.tan(ang),.122)
        }
      }else if(type==='post'){
        roof(lo,hi,sy+r+.48)
        for(const sign of [-1,1]){
          const px=x+sign*(r+.39)
          timber.box(px,1.84,.21,.169,3.68,.21,wood)
          timber.box(px-sign*.28,3.22,.205,.136,.92,.126,wood,sign*.76)
          steel.box(px,.35,.21,.197,.24,.24,iron)
        }
        for(let i=0;i<5;i++)timber.box(x+.17*i-.52,.61,-.71,.156,1.18,.132,wood)
        timber.box(x-.18,1.16,-.71,1.14,.126,.236,wood)
        for(const a of [-.12,.18,.29]){
          timber.box(x+.69+a,1.22,-.86,.042,2.39,.042,wood,a)
          steel.pillar(x+.69+a-1.22*Math.sin(a),2.35,-.86,.087,.27,iron,0,5)
        }
      }
    }else{
      wall(lo,hi,h,z,Math.round(h/.3))
      if(type==='gallery'){
        const y=h-.32
        timber.box(x,y-.77,.05,w,1.56,.79,color(0x2d2620))
        for(let px=lo+.11;px<hi-.06;px+=.19){
          timber.box(px,y-.76,.446,.185,1.43,.068,wood.clone().multiplyScalar(.48+rand()*.53))
        }
        for(const i of [-1,0,1]){
          timber.box(x+i*w*.46,y-.72,.51,.156,1.54,.176,wood)
          timber.box(x+i*w*.44,y-1.96,.004,.16,1.45,.21,wood,0,0,.677)
        }
        for(const s of [-1,1])timber.box(x+s*w*.219,y-.69,.534,.138,2.06,.123,wood,s*.843)
        for(const d of [.03,-1.49])timber.box(x,y+d,.51,w,.16,.16,wood)
        roof(lo,hi,y+.29)
      }else{
        for(const px of [x-.43,x+.43]){
          b.box(px,h-1.08,-.392,.137,.72,.048,shadow)
          b.box(px,h-.662,-.3,.59,.127,.32,stone())
          b.box(px,h-1.492,-.3,.59,.127,.32,stone())
        }
      }
    }
    if(type!=='gallery'){
      b.box(x,h+.07,-.75,w,.14,1.19,stone())
      for(let px=lo+.4;px<hi-.2;px+=1.13){
        if(rand()>.18){
          const height=.24+rand()*.39
          b.box(px,h+.14+height/2,-.79,.77,height,.88,stone())
          b.box(px,h+.17+height,-.79,.82,.105,.94,trim(),(rand()-.43)*.06)
        }
      }
    }
  }
  const styles=[
    ['post','gallery','bricked','cell'],
    ['plain','brace','cell','gallery','plain','post'],
    ['bricked','cell','gallery','post','plain','plain'],
    ['gallery','post','brace','plain','cell','bricked']
  ]
  const heights=[[5.63,6.83,4.49,4.16],[4.9,5.16,5.3,6.46,6.35,5.1],
    [5.21,5.84,6.62,5.8,4.71,4.59],[6.33,5.31,4.74,4.53,5.32,5.06]]
  for(let side=0;side<4;side++){
    const yaw=side*PI*.5
    for(const g of [b,timber,steel,cloth,glow])g.place(-wallPlane*Math.sin(yaw),0,-wallPlane*Math.cos(yaw),yaw)
    for(const [i,kind] of styles[side].entries()){
      const x=side===0?[-10.23,-6.28,6.25,10.22][i]:(i-2.5)*4.08
      // Keep the original two bays for the bell duel. The campaign road
      // occupies this opening until the knight crosses into the courtyard.
      const separate=side===2&&(i===2||i===3)
      const saved=[b,timber,steel,cloth,glow] as const
      if(separate){
        b=new Masonry();timber=new Batch();steel=new Batch();cloth=new Batch();glow=new Batch()
        for(const g of [b,timber,steel,cloth,glow])g.place(0,0,wallPlane,yaw)
      }
      bay(x,side===0?4.08:4.14,heights[side][i],kind)
      if(separate){
        b.build(rear);timber.finish(rear,surface('oak'),true)
        steel.finish(rear,surface('forged'),true);cloth.finish(rear,surface('canvas'),true)
        glow.finish(rear,new T.MeshBasicMaterial({vertexColors:true}),false,false)
        ;[b,timber,steel,cloth,glow]=saved
      }
    }
    buttress(-12.32,6.29,.98)
    buttress(12.32,6.22,1.14)
    for(const sign of [-1,1]){
      buttress(sign*8.16,heights[side][sign>0?heights[side].length-2:1]+.23,.72)
      if(side!==0)buttress(sign*4.08,heights[side][sign>0?3:2]+.09,.69)
      for(let i=0;i<31;i++){
        const r=.028+rand()**2*.17
        b.stamp(shard,v(sign*(2.89+rand()*9),.175,rand()**2*.9-.045),v(r,r*.68,r*.92),stone())
      }
    }
    if(side===1){
      torch(-4.08,2.51,.35)
      chain(steel,v(-8.28,4.74,.42),v(-4.27,4.61,.43),1.35)
      chain(steel,v(-8.28,4.74,.42),v(-8.33,2.81,.46))
    }
    if(side===2)torch(4.08,2.17,.34)
    if(side===3)torch(-8.16,2.41,.33)
    if(side!==0)continue

    // The original prison entrance. Recessed iron runners, massive hinge
    // barrels, a pair of slave wheels and chain loops follow the arch.
    const gateRadius=2.2, spring=3.12
    for(const sign of [-1,1]){
      const x=sign*3.63,h=sign<0?7.72:6.48
      buttress(x,h,1.67)
      b.box(x,h*.5,-1.68,1.7,h,2.55,stone())
      for(let i=0;i<3;i++){
        const px=x+(i-1)*.631
        b.box(px,h-.38,.21,.264,.53,.49,trim())
        b.box(px,h-.65,.12,.181,.28,.35,stone())
      }
      if(sign<0){
        for(let j=0;j<2;j++) b.box(x+(j-.5)*1.16,h+.35,-.22,.61,.63,1.41,stone())
        banner(cloth,x,h-1.23,.41)
      }else{
        b.box(x,h-1.37,.37,.27,.96,.136,shadow)
        glow.box(x,h-1.37,.446,.086,.78,.023,color(0xf1af63))
        b.box(x,h-1.91,.36,.79,.137,.34,trim())
      }
      for(let i=0;i<8;i++){
        const px=sign*2.5,y=(i+.5)*.39
        b.box(px,y,-.54,.604,.376,1.59,stone())
        block(px,y,.254,.599,.374,trim())
      }
      b.box(sign*2.52,.27,-.476,.77,.54,1.69,trim())
      b.box(sign*2.52,spring-.16,-.45,.79,.3,1.69,trim())
      for(let j=0;j<18;j++){
        const a=j*PI/36,d=(j+1)*PI/36
        const p=(k:number,y:number)=>v(sign*gateRadius*Math.cos(k),y,-.28)
        const z=(k:number)=>spring+gateRadius*Math.sin(k)
        b.quad(p(a,z(a)),p(a,6.04),p(d,6.04),p(d,z(d)),stone())
      }
      for(let i=0;i<9;i++){
        const y=3.3+i*.308,r=Math.sqrt(Math.max(0,2.53**2-(y-3.12)**2))
        course(sign>0?r:-2.72,sign>0?2.72:-r,y,.31,-.27,.64,.76)
      }
      const px=sign*2.09
      for(const z of [-.68,-.25]) steel.box(px,1.69,z,.159,3.38,.133,iron)
      for(const y of [.56,2.46]){
        steel.pillar(px,y-.31,-.17,.105,.62,iron)
        for(const d of [-.23,.23])steel.pillar(px,y+d,-.17,.121,.058,iron)
      }
      for(const dx of [.16,.38]){
        steel.box(px+sign*dx,1.59,.361,.046,2.67,.021,color(0x302821))
      }
      const spool=v(sign*2.38,3.41,.478)
      steel.rod(spool,spool.clone().add(v(0,0,.19)),.263,iron,1,16)
      steel.rod(spool,spool.clone().add(v(0,0,.23)),.102,color(0x999085),1,8)
      chain(steel,v(sign*2.57,.68,.442),v(sign*2.57,3.42,.562))
      chain(steel,v(sign*2.23,2.01,.475),v(sign*2.23,3.42,.562))
      chain(steel,v(sign*2.51,3.6,.504),v(sign*2.97,4.27,.42),.109)
    }
    torch(-3.63,2.27,.39)
    torch(8.16,2.05,.39)
    arch(b,0,spring,gateRadius,.554,.32,trim,19)
    // Continuous soffit behind the joints stops sky showing through the cuts.
    for(let i=0;i<38;i++){
      const p=(t:number,r:number,z:number)=>v(Math.cos(t*PI/38)*r,spring+Math.sin(t*PI/38)*r,z)
      b.quad(p(i,2.213,-.87),p(i,2.213,.22),p(i+1,2.213,.22),p(i+1,2.213,-.87),mortar)
      b.quad(p(i,2.214,.21),p(i,2.86,.21),p(i+1,2.86,.21),p(i+1,2.214,.21),mortar)
    }
    arch(b,0,spring,gateRadius+.56,.131,.086,stone,23)
    b.box(0,6.13,-.46,5.62,.24,1.52,trim())
    b.box(0,6.265,-.42,5.72,.085,1.67,stone())
    for(const s of [-1,1]){
      const x=s*1.12
      timber.box(x,7.341,0,.24,2.14,.35,wood)
      timber.box(s*1.61,6.71,0,.18,1.37,.22,wood,s*.806)
      steel.box(x,6.438,0,.295,.298,.39,iron)
      steel.box(x,7.765,0,.275,.115,.39,iron)
      rivet(x,8.12,.23,.054)
      chain(steel,v(x,6.93,.22),v(2.54*s,6.37,.21),.23)
    }
    timber.box(0,8.13,0,3.11,.263,.389,wood)
    roof(-1.56,1.56,8.345)
  }
  // Bake skylight occlusion along the wall feet and where two walls meet.
  // Torches give a softer secondary bounce beyond the direct light radius.
  for(const group of [b,timber,steel]){
    const pos=group.xyz, rgb=group.rgb
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i], y=pos[i+1], z=pos[i+2]
      const corner=1-Math.max(0,Math.min(1,(Math.min(Math.abs(x),Math.abs(z))-7.68)/4.61))
      const ao=(.31+.69*corner)*(.37+.63*Math.min(1,y/1.85))
      const damp=y<2.7?.78+.21*Math.sin(x*.76+z):1
      let warmth=0
      for(const p of flames){
        const d=(x-p.x)**2+(y-p.y-.24)**2+(z-p.z)**2
        if(d<11){
          warmth+=Math.max(0,1-d/11)**2*.38
          if(p===flames[2]||p===flames[3])warmth+=Math.max(0,1-d/11)**2*3.75/(d+.28)
        }
      }
      rgb[i]*=ao*damp+warmth*1.45
      rgb[i+1]*=ao*damp+warmth*.39
      rgb[i+2]*=ao*damp+warmth*.067
    }
  }
  b.build(scene)
  timber.finish(scene,surface('oak'),true)
  steel.finish(scene,surface('forged'),true)
  cloth.finish(scene,surface('canvas'),true)
  glow.finish(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false)
  const grate=new Batch()
  for(let i=-6;i<=6;i++){
    const x=i*.315
    grate.box(x,3.03,0,.127,5.49,.147,iron)
    grate.rod(v(x,.464,0),v(x,.013,0),.16,iron,0,4)
    grate.box(x,.456,0,.176,.094,.181,iron)
  }
  for(const y of [.735,1.015,2.57,3.33,4.13,5.159]){
    grate.box(0,y,.073,4.24,.111,.121,iron)
    for(let i=-6;i<=6;i++)grate.stamp(shard,v(i*.315,y,.143),v(.048,.048,.028),color(0x91908b))
  }
  for(const s of [-1,1])grate.box(s*1.07,1.761,.162,.086,2.29,.062,iron,-s*.788)
  grate.box(0,1.685,.17,.28,.371,.137,color(0x785937))
  grate.box(0,1.66,.246,.04,.088,.014,shadow)
  const gate=grate.finish(scene,surface('forged'),true)
  gate.position.z=-wallPlane-.463
  const large=castBell(scene).root
  large.position.set(0,8,-wallPlane+.02)
  large.scale.setScalar(1.13)
  return {gate,large,rear}
}

function noiseMap(rand:()=>number) {
  const data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++)data[i]=Math.floor(256*rand())
  const tex=new T.DataTexture(data,256,256,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter; tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

function nightSky(scene:T.Scene, noise:T.Texture) {
  // View-relative sky with a thin veil of stratus under the moon.
  const mat=new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{grain:{value:noise},time:{value:0}},
    vertexShader:`
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float time;
      varying vec3 direction;
      void main() {
        vec3 d=normalize(direction);
        vec3 moon=normalize(vec3(.086,.431,-1.));
        float m=distance(d,moon);
        // Angular cloud coordinates stay well conditioned at the horizon.
        // Whole texture repeats around the azimuth avoid a seam behind us.
        float h=max(0.,d.y);
        float az=atan(d.x,-d.z);
        vec2 uv=vec2(az*.15915494,h*1.5)*.25+vec2(.00023*time,.115);
        float clouds=.45*texture2D(grain,uv).r+.29*texture2D(grain,uv*2.34).r+
          .15*texture2D(grain,uv*5.06).r+.073*texture2D(grain,uv*11.26).r+
          .037*texture2D(grain,uv*26.05).r;
        float wisps=smoothstep(.28,.74,clouds);
        float toward=exp(-abs(az)*2.25);
        float haze=exp(-h*3.87);
        vec3 rgb=mix(vec3(.012,.022,.036),vec3(.24,.299,.353),haze);
        rgb*=1.11-.745*wisps;
        rgb+=vec3(.36,.418,.471)*toward*(1.05-.58*wisps)*exp(-2.75*abs(h-.28));
        rgb+=vec3(.57,.62,.665)*exp(-m*7.3)*(1.21-.73*wisps);
        rgb+=vec3(.44,.52,.58)*exp(-m*21.);
        vec3 eye=mat3(viewMatrix)*d, lunar=mat3(viewMatrix)*moon;
        float moonRadius=distance(eye.xy/min(-.02,eye.z),lunar.xy/min(-.02,lunar.z));
        float disk=(1.-smoothstep(.043,.045,moonRadius))*step(lunar.z,0.);
        float maria=texture2D(grain,d.xy*.43).r*.2+texture2D(grain,d.xy*1.4).r*.1;
        rgb=mix(rgb,vec3(.985,1.12,1.25)-maria,disk);
        rgb=mix(rgb,vec3(.082,.11,.164),smoothstep(.56,.81,clouds)*.43);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(20,24,16),mat)
  sky.frustumCulled=false
  sky.renderOrder=7
  scene.add(sky)
  return mat
}

// Build the tree line in one cutout batch. Forked, drooping branches give
// the dark silhouettes fine detail without spending geometry on each needle.
function pines(scene:T.Scene,rand:()=>number){
  const n=256, h=n*2, ink=new Uint8Array(n*h*4)
  // Keep RGB white in transparent pixels. Mip filtering must soften coverage
  // without introducing a dark fringe around the cutout.
  ink.fill(255)
  for(let i=3;i<ink.length;i+=4)ink[i]=0
  function stroke(x:number,y:number,dx:number,dy:number,w:number){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)))
    for(let j=0;j<=steps;j++){
      const t=j/steps,r=Math.max(.52,w*(1-.79*t))
      const a=x+t*dx,b=y+t*dy
      for(let u=Math.ceil(a-r);u<=a+r;u++){
        for(let v=Math.ceil(b-r);v<=b+r;v++){
          if(u<0||u>=n||v<0||v>=h)continue
          const index=(u+v*n)*4
          ink[index]=ink[index+1]=ink[index+2]=ink[index+3]=255
        }
      }
    }
  }
  stroke(128,0,1,509,6)
  for(let i=0;i<116;i++){
    const sign=i%2?1:-1,y=99+i*3.46,r=(.36+.71*rand())*Math.pow(1-y/512,.81)
    const width=126*r
    const slope=(.78-rand()*.69)*r
    stroke(128,y,sign*width,-width*slope,2.7)
    for(let j=0;j<width*.31;j++){
      const t=j/(width*.31), x=128+width*t*sign,offset=y-width*t*slope
      const span=(.4+rand())*24*r*(1.55-t)
      const dy=(-1+1.54*rand())*span
      const dx=(.31+.63*rand())*span*sign
      stroke(x,offset,dx,dy,3.2)
      for(let k=0;k<5;k++){
        const a=k*.194
        stroke(x+dx*a,offset+dy*a,(rand()*.6+.33)*sign*8,rand()*21-15,.94)
      }
    }
  }
  const map=new T.DataTexture(ink,n,h)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=true; map.needsUpdate=true
  const positions:number[]=[],uv:number[]=[],rgb:number[]=[]
  function tree(x:number,y:number,z:number,size:number,r:number,c:T.Color){
    const theta=Math.atan2(-x,-z)
    for(const a of [theta,theta+1.17]){
      const w=r*Math.cos(a),d=-r*Math.sin(a)
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        positions.push(x+(u-.5)*w,y+size*v,z+(u-.5)*d)
        uv.push(u,v)
        const shade=.62+v*.73
        rgb.push(c.r*shade,c.g*shade,c.b*shade)
      }
    }
  }
  const ridge=new Batch()
  const elevation=(a:number)=>6.7+Math.sin(a*4)*2.17+Math.sin(a*11)*1.34+Math.sin(a*27)*.38
  for(let j=0;j<214;j++){
    const a=j*TAU/214,d=(j+1)*TAU/214
    const p=(t:number,h:number)=>v(Math.sin(t)*42,h,Math.cos(t)*42)
    ridge.quad(p(a,-2),p(a,elevation(a)),p(d,elevation(d)),p(d,-2),color(0x233238))
    const h=2+rand()*5.2,pt=p(a,elevation(a)-.65)
    tree(pt.x,pt.y,pt.z,h,h*.59,color(0x1b2a34))
  }
  ridge.finish(scene,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),false,false)
  for(let i=0;i<122;i++){
    const a=i*TAU/122,r=21+rand()*13
    const x=Math.sin(a)*r,z=Math.cos(a)*r
    if(Math.abs(x)<2.1&&z<0)continue
    const size=4.6+rand()*5.94
    tree(x,-.3,z,size,size*.57,color(0x222b2f))
  }
  for(let i=0;i<63;i++){
    const d=5.67+rand()*21,x=(i%2?1:-1)*(3.67+rand()*8)
    const size=6+rand()*5
    tree(x,0,-12-d,size,size*.43,color(0x132123).multiplyScalar(.5+rand()*.61))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const cutouts=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.41})
  scene.add(new T.Mesh(geo,cutouts))
}

function horizon(scene:T.Scene,rand:()=>number){
  const b=new Batch(), windows=new Batch()
  const cold=color(0x353a3e), cap=color(0x212a33)
  function tower(x:number,z:number,w:number,h:number,covered:boolean){
    b.box(x,h/2,z,w,h,w,cold)
    for(const y of [h*.57,h-.86,h-.27])b.box(x,y,z,w+.38,.261,w+.38,cold)
    for(const sign of [-1,1]){
      b.box(x+sign*(w*.5-.136),h*.5,z,.43,h,w+.29,cold)
      for(const y of [h*.57-1.5,h-2.267]){
        b.box(x+sign*w*.22,y,z+w*.5,.281,1.26,.116,cap)
        if(rand()<.43)windows.box(x+sign*w*.22,y,z+w*.5+.063,.083,.97,.031,color(0xc89b62))
      }
      b.box(x+sign*(w*.5+.07),h-2.267,z+w*.23,.121,1.19,.254,cap)
    }
    for(let i=-2;i<=2;i++){
      b.box(x+i*w*.207,h-.599,z+w*.5,.286,.54,.59,cold)
      if(!covered) {
        b.box(x+i*w*.209,h+.416,z+w*.444,.589,.936,.821,cold)
        b.box(x-w*.44,h+.416,z+i*w*.209,.821,.936,.589,cold)
        b.box(x+w*.44,h+.416,z+i*w*.209,.821,.936,.589,cold)
      }
    }
    if(covered){
      b.box(x,h+.55,z,w+.24,1.09,w+.24,cap)
      for(let j=-2;j<=2;j++)b.box(x+j*w*.21,h+.56,z,w*.085,1.22,w+.48,cold)
      b.box(x,h+.986,z,w+.57,.214,w+.57,cap)
      const r=w*.58,a=v(x-r,h+1,z-r),d=v(x+r,h+1,z-r),e=v(x+r,h+1,z+r),f=v(x-r,h+1,z+r)
      const l=v(x-r*.44,h+2.59,z),g=v(x+r*.44,h+2.59,z)
      b.quad(f,e,g,l,cap);b.quad(d,a,l,g,cap)
      b.tri(d,g,e,cap);b.tri(f,l,a,cap)
      b.box(x+r*.47,h+2.215,z+.26,.473,2.03,.593,cold)
      b.box(x+r*.47,h+3.22,z+.26,.58,.19,.71,cap)
    }
  }
  for(let i=0;i<4;i++){
    const yaw=i*PI/2
    b.place(0,0,0,yaw);windows.place(0,0,0,yaw)
    if(i!==3){
      const x=i===0?-13.44:i===1?4.61:-6.11
      b.box(x,4,-25,16,8,6,cold)
      tower(x,-24,5.36,i===0?11.24:12.3,i!==2)
      tower(x-5.7,-22,3.34,9.5,false)
      if(i===1)tower(x+6,-21,4.4,10,true)
    }else{
      b.box(5,3.93,-20.6,16,7.86,4.2,cold)
      for(let j=-1;j<8;j++)b.box(j*1.77,8.27,-18.8,1.02,.96,1.06,cold)
    }
  }
  pines(scene,rand)
  woodland(scene,rand)
  b.finish(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),false,false)
  windows.finish(scene,new T.MeshBasicMaterial({vertexColors:true}),false,false)
}

function woodland(scene:T.Scene,rand:()=>number) {
  const b=new Batch()
  b.box(0,-.33,-26,29,.55,30,color(0x233d49))
  const path=(d:number)=>Math.sin(d*.39)*Math.min(1,d*.11)*1.6
  const width=(d:number)=>1.05+Math.exp(-.23*d)*1.2
  const side=(d:number,s:number)=>v(path(d)+s*(width(d)+rand()*.18),-.018,-12-d)
  let a=v(-2.24,-.017,-12),c=v(2.24,-.017,-12)
  for(let j=1;j<46;j++){
    const d=j*.6, l=side(d,-1), r=side(d,1)
    const shade=color(0x5a7086).multiplyScalar(.7+.26*Math.cos(d*1.09)+.085*rand())
    b.quad(a,c,r,l,shade)
    a=l; c=r
    for(const p of [l,r]) {
      const sign=p.x<path(d)?-1:1
      // Jagged shale banks, rushes and moonlit patches on the meandering path.
      for(let k=0;k<5;k++) {
        const scale=.04+rand()**2*.35
        const x=p.x+sign*(rand()*.98-.27)
        b.stamp(shard,v(x,.008,p.z+rand()*.41),v(scale,.55*scale,scale*.74),
          color(0x455565).multiplyScalar(.7+rand()*.55))
        for(let n=-2;n<=2;n++) {
          const h=rand()*.43+.13
          b.tri(v(x-.04,0,p.z),v(x+.04,0,p.z),v(x+n*.14,h,p.z+.16),
            color(0x33565a).multiplyScalar(.64+rand()*.63))
        }
      }
      const z=p.z+.47*rand()
      const x=p.x-sign*width(d)*rand()*.9
      b.stamp(shard,v(x,-.011,z),v(.07+rand()*.28,.012,.08+rand()*.21),shade.clone().multiplyScalar(.7+rand()*.9))
      if(j>=5&&j%5===0){
        const x=p.x+sign*(1.2+rand()*2.4), z=p.z-1.3-rand()
        const stem=color(0x1b2429)
        const h=.77+rand()*.56
        b.pillar(x,0,z,.25+rand()*.16,7.18*h,stem,.10,7)
        for(let k=0;k<8;k++){
          const dx=(k%2?1:-1)*(1.55-k*.13)
          b.rod(v(x,(2+k*.7)*h,z),v(x+dx,(3+k*.7)*h,z),.078,stem,.19,4)
          b.rod(v(x+dx*.55,(2.55+k*.7)*h,z),v(x+dx*.74,(3.4+k*.7)*h,z+.14),.045,stem,.01,4)

        }
        b.pillar(x,0,z,.95,.65,stem,.25,5)
      }
    }
  }
  b.finish(scene,new T.MeshLambertMaterial({vertexColors:true}),false,false)
  // A shallow blanket of mist between successive ranks of trees.
  const fogMaterial=new T.ShaderMaterial({
    transparent:true, depthWrite:false, vertexShader:`
      varying vec2 tex;
      void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;
      void main(){
        float height=tex.y+.056*sin(tex.x*17.)+.02*sin(tex.x*59.);
        gl_FragColor=vec4(.51,.76,1.,.46*(1.-smoothstep(.01,.99,height)));
      }`
  })
  const mist=new T.PlaneGeometry(22,3.2)
  for(const d of [18,23,28,32]){
    const fog=new T.Mesh(mist,fogMaterial)
    fog.userData.farMist=d>24
    fog.position.set(0,1.56,-d)
    scene.add(fog)
  }
}

function radialMap(foot=false) {
  const pixels=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++) {
    const dx=Math.abs(i%64-31.5)/32,dy=Math.abs(Math.floor(i/64)-31.5)/32
    const d=foot?Math.hypot(Math.max(0,dx-.34)*1.55,Math.max(0,dy-.77)*4.4):Math.hypot(dx,dy)
    pixels.set([255,255,255,Math.round(255*Math.max(0,1-d)**2)],4*i)
  }
  const tex=new T.DataTexture(pixels,64,64)
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}

function practiceYard(scene:T.Scene,halo:T.Texture) {
  const group=new T.Group(),rand=randomStream()
  scene.add(group)
  const grain=new Batch(), cloth=new Batch(), fixings=new Batch(), timber=new Batch()
  const straw=color(0xc6a165), jute=color(0x986f47), flax=color(0xc0a67a)
  const rust=color(0x713b25), pitch=color(0x231e1b)
  const shade=new T.MeshBasicMaterial({map:halo,color:0x080e13,transparent:true,depthWrite:false})
  const shadow=(parent:T.Group,x:number,z:number,w:number,h:number)=>{
    const contact=new T.Mesh(new T.PlaneGeometry(w,h),shade)
    contact.rotation.x=-PI/2
    contact.position.set(x,.021,z)
    parent.add(contact)
  }
  const feet=new T.MeshBasicMaterial({color:0x090e12,map:radialMap(true),transparent:true,depthWrite:false,opacity:.86})
  function footprint(parent:T.Group,x:number){
    const patch=new T.Mesh(new T.PlaneGeometry(.515,1.302),feet)
    patch.position.set(x,.019,0);patch.rotation.x=-PI/2
    parent.add(patch)
  }
  const base=new T.Group(),dummy=new T.Group()
  group.add(base,dummy)
  base.position.set(dummySite.x,0,dummySite.z);base.rotation.y=.7
  dummy.position.copy(base.position);dummy.rotation.order='YXZ';dummy.rotation.y=.7
  shadow(base,0,0,2.23,1.99)
  for(const sign of [-1,1]){
    timber.box(.27*sign,.063,0,.164,.203,1.04,wood)
    timber.box(.185*sign,.291,0,.123,.608,.159,wood,sign*.57)
    footprint(base,sign*.27)
  }
  timber.box(0,.168,0,1.03,.132,.188,wood)
  timber.finish(base,surface('oak'),true)
  grain.box(0,.962,0,.121,1.69,.116,wood)
  grain.box(0,1.278,0,1.44,.109,.146,wood,-.034)
  for(let j=0;j<9;j++){
    const x=(rand()-.5)*.139
    grain.tri(v(x,.31,.059),v(x+.009,.32,.059),v(x+.003,.43+rand()*.44,.059),pitch)
  }
  const bound=(y:number,r:number,n:number)=>{
    for(let j=0;j<n;j++){
      const a=y+j*.022
      cloth.pillar(0,a,0,r+rand()*.008,.021,j%3?jute:flax,1,14)
    }
  }
  bound(.47,.131,4)
  // Bundles extend past their bindings, with broken reeds and dark ends.
  for(const sign of [-1,1]){
    const y=1.28-sign*.017
    cloth.rod(v(sign*.19,y,0),v(sign*.59,y-.015*sign,0),.111,straw,.89,12)
    for(let j=0;j<80;j++){
      const a=TAU*j/80, s=Math.sin(a),c=Math.cos(a)
      const q=v(sign*.365,y+s*.09,c*.09)
      const r=v(sign*.523,y+s*.085-sign*.014,c*.085)
      const end=.6+.11*rand(), radius=.104+rand()*.049
      const tint=straw.clone().multiplyScalar(.43+rand()*.86)
      cloth.rod(q,r,.012,tint,1,4)
      cloth.rod(r,v(sign*end,y+s*radius-.016*sign,c*radius),.009,tint,.24,4)
    }
    for(let j=0;j<5;j++){
      const x=sign*(.447+j*.019)
      cloth.rod(v(x,y-.012*sign,0),v(x+sign*.019,y-.012*sign,0),.111,j%2?jute:flax,1,13)
    }
  }

  // Wrapped burlap, shaped over the straw. Paint and cuts follow that same
  // rounded surface so the hand-painted mark reads from either approach.
  const profile=[[.703,.142],[.768,.194],[.83,.206],[.94,.213],[1.19,.265],[1.36,.301],
                 [1.409,.28],[1.46,.109],[1.52,.097],[1.582,.118],[1.679,.144],[1.765,.116],[1.82,.047]]
  function radius(h:number) {
    for(let j=1;j<profile.length;j++){
      const [a,r]=profile[j-1], [b,s]=profile[j]
      if(h<=b)return r+(s-r)*(h-a)/(b-a)
    }
    return .047
  }
  const puff=(a:number,h:number)=>{
    const r=radius(h)*(1+.031*Math.sin(8*a+h*2)+.022*Math.sin(13*a-h))
    return v(r*Math.sin(a),h,r*.841*Math.cos(a))
  }
  for(let i=0;i<26;i++){
    const a=i*TAU/26,b=(i+1)*TAU/26
    for(let j=1;j<profile.length;j++){
      const y=profile[j-1][0],z=profile[j][0]
      cloth.quad(puff(a,y),puff(b,y),puff(b,z),puff(a,z),flax.clone().multiplyScalar(.72+rand()*.28))
    }
  }
  for(let k=0;k<88;k++){
    const a=k*TAU/88,s=Math.sin(a),c=Math.cos(a)
    const h=.075+rand()*.13, tint=straw.clone().multiplyScalar(.56+rand()*.82)
    cloth.rod(v(.184*s,.773,.146*c),v(.216*s,.756-h,.175*c),.013,tint,.16,4)
    cloth.rod(v(.06*s,1.792,.05*c),v(.103*s,1.836+rand()*.087,.103*c),.008,tint,.17,4)
  }
  bound(.732,.198,4);bound(1.456,.119,3);bound(1.748,.121,2)
  // Knotted cord with a ragged fall of frayed ends.
  for(let i=0;i<7;i++){
    const p=v(-.137,.752,.126)
    const end=v(-.171+.034*rand(),.606+rand()*.054,.21+rand()*.04)
    cloth.rod(p,end,.006,jute,.56,5)
  }
  const clothPoint=(x:number,y:number,depth:number,sign:number)=>{
    const a=x/radius(y)
    const p=puff(a,y)
    p.z=sign*(p.z+depth)
    return p
  }
  function patch(x:number,y:number,w:number,h:number,tint:T.Color){
    const p=(i:number,j:number,d=.007)=>clothPoint(x+(i-.5)*w,y+(j-.5)*h,d,1)
    for(let i=0;i<4;i++)cloth.quad(p(i/4,0),p((i+1)/4,0),p((i+1)/4,1),p(i/4,1),tint)
    for(let i=0;i<6;i++){
      for(const k of [0,1]){
        cloth.rod(p(i/6,k,.011),p((i+.51)/6,k,.011),.0035,flax,1,4)
        cloth.rod(p(k,i/6,.011),p(k,(i+.51)/6,.011),.0035,flax,1,4)
      }
    }
  }
  patch(-.256,1.309,.154,.112,color(0x77523e))
  patch(.089,1.632,.098,.091,color(0x806442))
  patch(.19,.925,.123,.13,color(0x645444))
  for(const sign of [-1,1]){
    const mark=(a:number,r:number,depth=.014)=>{
      const w=r*(1+.025*Math.cos(5*a)+.022*Math.sin(9*a))
      return clothPoint(Math.sin(a)*w*1.15,1.143+Math.cos(a)*w,depth,sign)
    }
    for(const [inner,outer] of [[.161,.223],[.103,.126],[0,.064]]){
      for(let j=0;j<56;j++){
        const a=j*TAU/56,d=(j+1)*TAU/56
        if(rand()<.045)continue
        const dye=color(0x9d3123).lerp(flax,.031+rand()*.106)
        const r=outer+rand()*.007
        cloth.quad(mark(a,inner),mark(d,inner),mark(d,r),mark(a,r),dye)
      }
    }
    const cuts=[[-.167,1.317,.142,1.016],[-.104,1.338,.203,1.084],[-.193,1.028,.027,1.14]]
    for(const [x,y,z,h] of cuts){
      const p=(i:number,dy=0)=>clothPoint(x+(z-x)*i,y+(h-y)*i+dy*.57*Math.sin(i*PI)+.004*Math.cos(i*27),.024,sign)
      for(let i=0;i<9;i++){
        const a=i/9,b=(i+1)/9
        cloth.quad(p(a,-.018),p(a,.009),p(b,.009),p(b,-.015),color(0x46362b))
        cloth.quad(p(a,.009),p(a,.013),p(b,.018),p(b,.009),straw)
      }
    }
  }
  grain.finish(dummy,surface('oak'),true)
  cloth.finish(dummy,surface('canvas'),true)

  const stand=new T.Group()
  stand.position.set(bellSite.x,0,bellSite.z);stand.rotation.y=-.54
  group.add(stand)
  shadow(stand,0,0,2.69,1.61)
  const oak=new Batch(),rope=new Batch()
  for(const sign of [-1,1]){
    const x=sign*.478
    oak.box(x,.961,0,.152,1.865,.168,wood)
    oak.box(x,.069,0,.225,.212,.926,wood)
    footprint(stand,x)
    oak.box(x*.79,1.642,0,.093,.481,.13,wood,sign*.64)
    for(const s of [-1,1]){
      oak.box(x,.446,s*.156,.101,.721,.118,wood,0,0,-s*.53)
      fixings.box(x,.138,s*.359,.239,.094,.105,iron)
      fixings.box(x,.724,s*.085,.171,.077,.027,iron)
      fixings.box(x,1.832,s*.112,.162,.311,.038,iron)
      for(const h of [1.73,1.922]){
        fixings.rod(v(x,h,s*.113),v(x,h,s*.151),.028,color(0x86837b),1,6)
      }
      oak.rod(v(x,.712,s*.085),v(x,.712,s*.135),.026,rust,1,7)
    }
    fixings.box(x,.265,0,.184,.105,.178,iron)
    fixings.box(x,1.323,0,.164,.063,.181,iron)
  }
  oak.box(0,1.836,0,1.322,.184,.22,wood)
  oak.box(0,1.945,0,1.34,.034,.248,color(0x8d7252))
  for(const s of [-1,1]){
    fixings.box(s*.068,1.816,0,.033,.281,.247,iron)
    fixings.box(s*.604,1.831,0,.051,.227,.239,iron)
    oak.rod(v(s*.28,1.839,.097),v(s*.28,1.839,.143),.023,rust)
  }
  // Rope passes over the axle and falls into a loop at the upright.
  for(let i=0;i<5;i++)rope.box(.251+i*.026,1.844,0,.024,.258,.27,jute)
  let last=v(.302,1.938,.135)
  for(let i=1;i<=38;i++){
    const t=i/38,a=t*TAU
    const next=v(.356+.024*Math.sin(4*t)+.012*Math.sin(a),1.937-t*1.17,.162+.021*Math.sin(14*t))
    rope.rod(last,next,.019,i%2?jute:flax,1,6)
    last=next
  }
  rope.stamp(rock,last,v(.039,.059,.034),jute)
  for(let i=0;i<14;i++)rope.rod(last,last.clone().add(v(rand()*.06-.03,-rand()*.094-.055,rand()*.047-.024)),.005,flax,.3,4)
  oak.finish(stand,surface('oak'),true)
  rope.finish(stand,surface('canvas'),true)
  fixings.finish(stand,surface('forged'),true)
  const {root:small,clapper}=castBell(stand,true)
  small.position.set(0,1.736,0)
  small.scale.setScalar(.478)
  const glimmer=new T.Sprite(new T.SpriteMaterial({
    map:halo,blending:T.AdditiveBlending,depthWrite:false,color:0xffd995,opacity:.54,
  }))
  glimmer.scale.set(.92,.45,1)
  glimmer.position.set(-.352,-1.059,.678)
  small.add(glimmer)
  return {group,base,dummy,small,clapper,glimmer}
}

export function flameShader(noise:T.Texture=noiseMap(randomStream())){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time:{value:0},grain:{value:noise}},
    vertexShader:`
      varying vec2 tex;
      varying float phase;
      void main(){
        vec3 p=modelMatrix[3].xyz;
        vec4 eye=viewMatrix*vec4(p,1.);
        phase=dot(p,vec3(3.21,1.94,4.33));
        eye.xy+=position.xy;
        tex=uv;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 tex;
      varying float phase;
      uniform float time;
      uniform sampler2D grain;
      void main(){
        float t=time+phase;
        vec2 uv=tex-vec2(.5,.18);
        float y=uv.y;
        vec2 scroll=vec2(tex.x*.024+phase,tex.y*.014-time*.025);
        float f=(texture2D(grain,scroll).r-.5)*.45+(texture2D(grain,scroll*2.71).r-.5)*.175;
        float lean=.4*sin(t*8.)+.14*cos(t*16.);
        float spread=abs(uv.x+lean*y*y+.124*sin(t*5.-7.*y)*y+f*y*.7);
        float heat=.72-1.6*spread-y-.65*abs(y)-f;
        heat=min(heat,(y+.174)*3.9);
        vec3 c=mix(vec3(.98,.235,.022),vec3(1.,.794,.256),smoothstep(.08,.51,heat));
        c=mix(c,vec3(1.,.987,.84),smoothstep(.46,.72,heat));
        gl_FragColor=vec4(c,smoothstep(.05,.228,heat));
      }`
  })
}
function torchlight(scene:T.Scene,coords:T.Vector3[],halo:T.Texture,noise:T.Texture){
  const flame=flameShader(noise)
  const mat=new T.SpriteMaterial({map:halo,color:0xff6816,opacity:.18,depthWrite:false,blending:T.AdditiveBlending})
  const lights=coords.map((p,i)=>{
    const glow=new T.Sprite(mat)
    glow.position.copy(p); glow.scale.set(1.5,1.77,1)
    const tongue=new T.Mesh(new T.PlaneGeometry(.571,.99),flame)
    tongue.position.copy(p);tongue.position.y+=.178
    const lamp=new T.PointLight(0xff9247,6.2,5.7,2)
    lamp.position.copy(p).multiplyScalar(.986)
    lamp.position.y+=.081+(i%3)*.021
    scene.add(glow,tongue)
    if(i!==2&&i!==3)scene.add(lamp)
    return lamp
  })
  return (t:number)=>{
    flame.uniforms.time.value=t
    for(const [i,light] of lights.entries()){
      const pulse=Math.sin(t*9+3.15*i)+.57*Math.sin(t*21+i*7)
      light.intensity=[10.1,9.02,7.63,6.24,10.22][i]+pulse*.42
    }
  }
}

function drizzle(scene:T.Scene, rand:()=>number) {
  const starts:number[]=[],ends:number[]=[]
  for(let i=0;i<910;i++) {
    const x=rand()*26-13,y=rand()*14,z=rand()*26-13
    starts.push(x,y,z,x,y,z)
    ends.push(0,.075+rand()*.16)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(starts,3))
  geo.setAttribute('tail',new T.Float32BufferAttribute(ends,1))
  const mat=new T.ShaderMaterial({
    uniforms:{time:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time;
      attribute float tail;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-time*(7.9+.066*p.x),14.)+tail;
        p.x+=.8-.105*p.y;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        alpha=.17*smoothstep(.7,4.,-eye.z)*(1.-smoothstep(12.,27.,-eye.z))*(1.-tail*3.);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float alpha;
      void main() {gl_FragColor=vec4(.75,.88,1.,alpha);}`
  })
  const rain=new T.LineSegments(geo,mat)
  rain.frustumCulled=false
  scene.add(rain)
  return rain
}

export class Arena {
  trainingDummy(){
    const group=new T.Group()
    for(const source of [this.props.base,this.props.dummy]){
      const part=source.clone()
      part.position.set(0,0,0);part.rotation.set(0,0,0)
      group.add(part)
    }
    return group
  }
  private backdrop:T.Object3D[]=[]
  private wetStones:(time:number)=>void
  private moon=new T.DirectionalLight(0xc5deff,2.1)
  private gatehouse:ReturnType<typeof fortress>
  private props:ReturnType<typeof practiceYard>
  private lights:ReturnType<typeof torchlight>
  private sky:ReturnType<typeof nightSky>
  private rain:ReturnType<typeof drizzle>
  private time=0
  private gateLift=0
  private chime=0
  private knock=0

  constructor(scene:T.Scene,compact=false) {
    compactTiles=compact
    const rand=randomStream(), noise=noiseMap(rand), halo=radialMap()
    scene.background=color(0x6c8dac)
    scene.fog=new T.FogExp2(0x738491,.023)
    this.moon.position.set(7,16,-14)
    this.moon.castShadow=true
    const shadow=this.moon.shadow
    Object.assign(shadow.camera,{near:.5,far:50,top:18,bottom:-18,left:-18,right:18})
    shadow.camera.updateProjectionMatrix()
    shadow.mapSize.set(1024,1024)
    shadow.bias=-.00037; shadow.normalBias=.029
    scene.add(new T.HemisphereLight(0xc7ddff,0x897581,.83),this.moon)

    const flames:T.Vector3[]=[]
    this.gatehouse=fortress(scene,rand,flames)
    this.wetStones=paving(scene,rand,noise,flames)
    const before=scene.children.length
    horizon(scene,rand)
    this.backdrop=scene.children.slice(before)
    scene.add(this.moon.target)
    this.sky=nightSky(scene,noise)
    this.props=practiceYard(scene,halo)
    this.lights=torchlight(scene,flames,halo,noise)
    this.rain=drizzle(scene,rand)
    this.update(0,false,false)
  }

  setQuality(size:number,rain:number) {
    this.compact=size===512
    for(const mesh of this.backdrop)if(mesh.userData.farMist)mesh.userData.cull=this.compact
    const s=this.moon.shadow
    if(s.mapSize.width!==size) {
      s.mapSize.set(size,size)
      s.map?.dispose()
      s.map=null
    }
    this.rain.geometry.setDrawRange(0,rain)
  }
  ring() {this.chime=1}
  private compact=false
  private shadowAge=1
  reset() {this.gateLift=this.chime=this.knock=0}
  hitDummy() {this.knock=1}
  update(dt:number,practice:boolean,won:boolean,approachZ?:number) {
    const south=approachZ!==undefined
    this.gatehouse.rear.visible=!south
    for(const mesh of this.backdrop)mesh.visible=!south&&!mesh.userData.cull
    this.shadowAge+=dt
    this.moon.shadow.autoUpdate=!this.compact
    if(this.compact&&(this.shadowAge>=1/30||!this.moon.shadow.map)){
      this.moon.shadow.needsUpdate=true
      this.shadowAge=0
    }
    const center=approachZ??0
    this.moon.position.z=center-14;this.moon.target.position.z=center
    this.rain.position.z=center
    this.rain.visible=!south||center<28||(center>51&&center<69)
    this.time+=dt
    const t=this.time
    this.sky.uniforms.time.value=this.rain.material.uniforms.time.value=t
    this.lights(t)
    this.wetStones?.(t)
    this.props.group.visible=practice
    this.props.glimmer.material.opacity=.16+.76*Math.max(0,Math.sin(t*2.43))**10
    this.props.clapper.rotation.z=.146*Math.sin(t*3.42)
    this.gateLift=won ? Math.min(1,this.gateLift+dt/2.45) : 0
    const u=this.gateLift
    // Retract into the sill. Lifting into the narrow arch would leave iron
    // bars protruding through the open belfry when the road is clear.
    this.gatehouse.gate.position.y=-6*u*u*(3-2*u)
    this.chime=Math.max(0,this.chime-dt*.55)
    this.knock=Math.max(0,this.knock-dt*1.73)
    const swing=Math.sin((1-this.chime)*13)*this.chime**2*.68
    this.gatehouse.large.rotation.z=swing
    this.props.small.rotation.z=swing
    this.props.dummy.rotation.x=-.23*Math.sin((1-this.knock)*10)*this.knock**2
  }
}
export { Batch, Masonry, arch, chain, banner, surface, radialMap, randomStream, rock, v, color, wood, iron, gold }
