import * as T from 'three'
import {Batch,color,v,rock,randomStream,wood,iron,gold,radialMap,arch,banner,surface} from '../arena.ts'
import {elevation as y,trail,span,lane,trees,bridges,huts,objects,pillars,tents} from './layout.ts'
import {smooth} from '../motion.ts'
import type {Forest} from './forest.ts'

const stone=color(0x737571),bark=color(0x49372e),moss=color(0x4b692f),leaf=color(0x285344)
const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const glow=new T.MeshBasicMaterial({vertexColors:true})
const wind={value:0},branches=solid.clone()
branches.onBeforeCompile=s=>{
  s.uniforms.clock=wind
  s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n transformed.x+=.012*max(position.y,0.)*sin(clock+instanceMatrix[3].z+position.y*.42);')
}
const twopi=Math.PI*2
function oak(i:number){
  const b=new Batch(),pine=i===1,dead=i===2
  const r=randomStream()
  for(let j=0;j<9;j++){
    b.place(0,0,0,j*2.4)
    b.rod(v(0,1+r(),0),v(0,-.21,1+r()*1.9),.45,bark,.07,5)
    b.rod(v(.39,-.2,0),v(.18,6+r()*3,0),.22,j%2?bark:color(0x624a36),.32,5)
  }
  b.pillar(0,-1,0,.63,13,bark,.22)
  for(let j=0;j<12;j++){
    const h=4+r()*7
    b.place(0,h,0,j*2.4)
    const tip=v(0,.55+r(),1+r()*2.4),fork=tip.clone().add(v(.9,1.2,.2))
    b.rod(v(),tip,.28,bark,.5,6);b.rod(tip,fork,.15,bark,.03,5)
    b.rod(tip,tip.clone().add(v(-.5,1.5,.83)),.14,bark,.04,5)
    if(!pine&&!dead){
      b.stamp(rock,tip,v(2.9,1.5,2.1),leaf)
      b.stamp(rock,fork,v(1.9,1.4,2),j%2?moss:color(0x416746))
      if(j%3===0)b.rod(tip,tip.clone().add(v(.23,-2.5,.1)),.065,moss,.12,4)
    }
  }
  b.place(0,0,0)
  if(pine)for(let j=0;j<7;j++)b.pillar(0,3.4+j*1.47,0,3.56-.37*j,4.7,j%2?leaf:color(0x193c34),0,10)
  return b.finish(new T.Group(),branches).geometry
}
function house(b:Batch,x:number,d:number){
  b.place(x,y(d),-d,x>0?-1.57:1.57)
  b.box(0,1.75,0,6,4.3,6,color(0x95856f))
  for(const side of [-1,1]){
    b.box(side*1.65,4.85,0,4.05,.35,7,color(0x383c43),-side*.61)
    for(let j=-3;j<=3;j++){
      b.box(side*j,1.9,3.03,.13,4,.19,bark)
      b.box(3.03*side,1.9,j,.2,4,.13,bark)
    }
    for(const h of [.23,2.5,3.86]){
      b.box(0,h,side*3.05,6.3,.16,.2,bark);b.box(side*3.05,h,0,.2,.16,6,bark)
    }
    b.box(side*1.8,1.8,3.13,1.08,1.36,.17,color(0x1a191e))
    b.box(side*1.8,1.8,3.24,.08,1.36,.14,wood)
    b.box(side*1.8,1.6,3.28,1.2,.16,.1,wood,.32*side)
  }
  b.box(0,1.24,3.14,1.38,2.5,.26,bark)
  b.box(1.5,4.49,-1,.9,3.4,.92,stone)
  for(let i=0;i<11;i++)b.box(0,3.96+i*.17,3,5.6-i*.5,.19,.13,wood)
}
function tent(b:Batch,x:number,d:number){
  b.place(x,y(d),-d,x>0?-1.7:1.35)
  for(const s of [-1,1]){
    b.box(s*.97,1.1,0,.07,3.23,4,color(0xa29068),s*.68)
    b.rod(v(0,2.42,1.94),v(2.6*s,0,2.7),.033,wood)
    b.rod(v(0,2.4,1.94),v(2*s,0,1.94),.075,bark)
    b.box(1.2*s,.36,2.1,.87,.77,.81,wood)
    for(const k of [-1,1])b.box(1.2*s+.31*k,.36,2.1,.085,.8,.85,iron)
  }
  b.box(0,1.21,2,.09,2.77,.09,bark)
}
function cart(b:Batch,x:number,d:number){
  b.place(x,y(d)+.98,-d,.26)
  for(let j=-2;j<=2;j++)b.box(0,j*.38,0,.15,.35,3.5,wood)
  for(const s of [-1,1]){
    b.box(.47,.9*s,0,1,.11,3.5,bark)
    b.box(.45,0,1.65*s,.95,1.78,.13,wood)
    b.rod(v(-.33,0,s),v(-1.3,0,s),.12,bark)
    for(let i=0;i<14;i++){
      const point=(k:number)=>v(-.92,.78*Math.sin(k*.449),s+.78*Math.cos(k*.449))
      b.rod(point(i),point(i+1),.08,wood);if(i%2===0)b.rod(v(-.92,0,s),point(i),.04,wood)
    }
  }
  for(let j=0;j<4;j++){
    b.rod(v(-.1,.73,j*.13),v(-.12,-.42,.57+j*.13),.042,color(0x170e0e),.14,4)
    const tip=v(-.83,.7-j*.31,-1.24+j*.16)
    b.rod(v(0,.43-j*.31,-1),tip,.022,wood);b.box(tip.x,tip.y,tip.z,.15,.1,.03,iron)
  }
}
function tower(b:Batch,x:number,d:number,castle=false){
  b.place(x,y(d),-d)
  for(const s of [-1,1]){
    for(const k of [-1,1])b.pillar(s*1.45,-.5,k*1.45,.24,8,bark)
    b.rod(v(s*1.45,0,1.45),v(-s*1.45,4.8,1.45),.15,wood)
    b.box(0,5.55,s*1.56,3.22,1,.1,wood)
  }
  b.box(0,5,0,3.65,.3,3.65,bark)
  if(castle)b.pillar(0,-.5,0,2.37,8.46,stone,1,12)
  b.pillar(0,7.46,0,3,castle?5:1.95,color(0x3a343a),0,castle?10:4)
  b.box(.14,4.5,1.73,.79,2.88,.03,color(0x82281d))
  b.box(.14,4.91,1.76,.36,.36,.04,gold,.78)
}
function landmarks(b:Batch,gl:Batch,inside:(d:number)=>boolean){
  if(inside(54)){
    b.place(0,y(54),-54);b.box(0,4,0,40,9,3,iron)
    const trim=()=>color(0x9a9285)
    b.place(0,y(54),-55.52,Math.PI);gl.place(0,y(54),-55.52,Math.PI)
    b.box(0,2.23,0,4,4.7,.1,color(0x090c11))
    for(let i=0;i<17;i++){
      const a=i*Math.PI/16
      b.box(Math.cos(a)*.98,3.1+Math.sin(a)*.98,0,2.1,.43,.19,color(0x090c11),a)
    }
    for(let i=-3;i<=3;i++){
      b.pillar(i*.49,3.95,0,.048,1.2,iron)
      b.pillar(i*.49,3.62,0,.005,.42,iron,18,4)
    }
    for(const s of [-1,1]){
      for(let i=0;i<7;i++)b.box(2.31*s,i*.46+.2,.15,.63,.44,.81,trim())
      banner(b,s*3.31,6.26,.22)
      for(let i=0;i<15;i++){
        b.box(s*3.35,i*.56+.23,.02,1.3,.55,.18,stone)
        if(i>=10)for(let k=0;k<3;k++)b.box(s*(.47+k*.92),i*.56+.23,.02,.89,.55,.18,stone)
      }
      b.rod(v(s*2.32,1.88,.63),v(s*2.32,2.43,1.01),.088,bark)
      gl.pillar(s*2.32,2.37,1.01,.13,.57,color(0xffb844),0)
    }
    arch(b,0,3.14,2,.64,.61,trim,17)
    b.box(0,6.35,.2,8,.26,.51,trim())
    for(let i=-10;i<=10;i++)b.box(1.9*i,8.9,0,1,1.56,3,stone)
    for(const s of [-1,1])tower(b,6*s,54,true)
  }
  for(const [x,d] of huts)if(inside(d))house(b,x,d)
  for(const [x,d] of [[4,70],[-5,323]])if(inside(d))cart(b,x,d)
  for(const [x,d] of tents)if(inside(d))tent(b,x,d)
  for(const d of [175,248])if(inside(d)){
    for(const s of [-1,1]){
      tower(b,-15+s*7,d+3)
      b.place(-15,y(d),-d)
      for(let j=0;j<15;j++){
        const x=s*(3+j*.43)
        b.pillar(x,-.35,0,.24,2.6,bark);b.pillar(x,2.2,0,.245,.48+(j%3)*.21,wood,0)
      }
      b.box(s*6,1.56,.22,6,.21,.22,wood)
    }
  }
  if(inside(337)){
    b.place(-5,y(337),-337)
    for(let i=0;i<14;i++){
      const a=i*twopi/14;b.box(Math.sin(a),.42,Math.cos(a),.41,.86,.28,stone,0,a)
    }
    b.box(-1,1.33,0,.18,2.75,.18,bark,.14);b.box(.9,1.3,0,.16,2.5,.18,bark)
    b.box(-.1,2.5,0,2.48,.21,.24,wood,-.13)
  }
  for(const d of bridges)if(inside(d)){
    b.place(0,y(d),-d)
    b.box(0,-.13,0,62,.2,6,color(0x54899a))
    for(let j=-30;j<30;j++)b.box(j,-.012,Math.sin(j*3)*2.7,.77,.012,.077,color(0x9abccd))
    for(const x of d===101?[0]:[-15,15]){
      for(let j=-7;j<=7;j++)b.box(x,.02,.435*j,6,.12,.415,j%2?wood:color(0x624933))
      for(const s of [-1,1]){
        for(let j=-3;j<=3;j+=2)b.pillar(x+3*s,-.45,j,.13,1.62,bark)
        b.box(x+3*s,.89,0,.16,.18,6.3,wood)
      }
    }
  }
  if(inside(350)){
    b.place(0,y(350),-350)
    for(let k=-1;k<=1;k+=2)for(let x=15;x<41;x+=3)b.stamp(rock,v(x,2.71,7.71*k),v(4,7,3),iron)
    b.stamp(rock,v(39,2,0),v(3.1,8,10),iron);b.stamp(rock,v(28,9,0),v(15,4.2,12),stone)
    for(let j=0;j<=7;j++)b.pillar(18+j*2.54,5.7,Math.sin(j)*3,.82,2,iron,0)
    for(let j=0;j<32;j++)gl.pillar(23+Math.cos(j*3)*7,0,Math.sin(j)*5.1,.09,.36+.23*Math.sin(j),color(0x5cffe3),0,5)
  }
  if(inside(402)){
    b.place(0,y(402),-402);b.pillar(0,-.14,0,8,.2,stone,1,48)
    for(let j=0;j<48;j++){
      const a=twopi*j/48,x=Math.sin(a),z=Math.cos(a)
      gl.place(0,y(402),-402,a)
      for(const s of [-1,1])gl.box(s*.08,.075,6.72,.045,.025,.44,color(0xffd577),0,.49*s)
      if(j%4||Math.abs(x)<.1)continue
      b.place(x*10,y(402),-402,a)
      b.pillar(0,0,0,1.28,1,iron);b.pillar(0,1,0,.87,2.66,stone,.59)
      b.stamp(rock,v(0,4,0),v(.5,.7,.55),stone)
      for(const s of [-1,1])b.rod(v(s*.64,3.42,0),v(0,2.69,-.83),.28,stone)
      b.pillar(0,.6,-.87,.1,2.68,iron);b.box(0,2.39,-.87,1,.13,.15,iron)
      b.pillar(0,-.5,2,1,4+j%5,iron,.8)
    }
  }
  if(inside(582)){
    b.place(0,0,-619);b.box(0,-3,0,120,6,61,leaf)
    for(let i=-14;i<=14;i++){
      b.place(i*2.85,0,-610+Math.sin(i)*3)
      b.pillar(0,-.54,0,3.23,6+3*Math.cos(i*4.5),leaf,0,8)
      b.pillar(0,0,0,1.78,4.2+Math.sin(i*6),moss,0,7)
    }
    for(let i=-4;i<=4;i++){
      const x=i*6.4
      const height=13+Math.cos(i*2)*3
      b.place(x,0,-619);b.pillar(0,0,0,2,height,iron)
      b.pillar(0,height,0,2.52,6,bark,0)
      b.pillar(0,height-.52,0,2.21,.5,stone)
      for(let h=7;h<height-1;h+=2)for(const s of [-1,1])b.box(s*.55,h,1.92,.37,1.15,.28,color(0x111620))
      for(let s=-2;s<=2;s++)b.box(s*1.35,8.58,0,.78,1.42,3.97,stone)
      b.box(0,4,0,7,9,4,iron)
    }
  }
}
function chunk(start:number,forms:T.BufferGeometry[]){
  const group=new T.Group(),b=new Batch(),gl=new Batch(),plants=new Batch(),r=randomStream()
  for(let i=0;i<start;i++)r()
  const instances=forms.map(()=>[] as T.Matrix4[]),inside=(d:number)=>d>=start&&d<start+24
  function tree(x:number,d:number,i:number,size:number){
    const scale=size*(.78+r()*.44)
    instances[i].push(new T.Matrix4().compose(v(x,y(d)-.3,-d),new T.Quaternion().setFromEuler(new T.Euler(.1*r(),twopi*r(),r()*.22-.11)),v(scale,scale*(.78+r()*.58),scale)))
  }
  for(const [x,d] of trees)if(inside(d))tree(x,d,d>418?2:d%2,1.05)
  for(let d=start;inside(d);d++){
    const edge=span(d),rot=d>419
    const gap=(x:number)=>Math.abs(Math.abs(x-trail(d))-lane(d))
    const floor=(x:number,k:number)=>v(x+.32*Math.sin(k*12.19+x*1.27),y(k)-(bridges.some(q=>Math.abs(q-k)<3)?.42:0),-k)
    for(let x=-39;x<39;x++){
      const path=gap(x+.5)<3.32+r()*.83||d>540
      const tint=color(rot?path?0x524349:0x362f3c:path?0x907555:0x405432)
      tint.multiplyScalar(.78+r()*.19+.15*Math.sin(d*.54+x*.52))
      b.quad(floor(x,d),floor(x+1,d),floor(x+1,d+1),floor(x,d+1),tint)
      if(Math.abs(x)>edge||bridges.some(k=>Math.abs(k-d)<4))continue
      if(path){
        const u=d+r()
        if(r()<.58)b.stamp(rock,v(x+r(),y(u)+.01,-u),v(.054+r()*.19,.04,.12),r()<.72?stone:wood)
      }else if(r()<.22)plants.stamp(rock,v(x,y(d),-d),v(.71,.28+r()*.4,.65),rot?bark:leaf)
      if(!path||r()<.12)for(let k=0;k<6;k++){
        const u=x+r(),z=-d-r(),h=(path?.11:.22)+r()*(path?.08:.42),a=y(-z)
        plants.tri(v(u-.065,a,z),v(u+.04,a,z),v(u+r()*.4-.14,a+h,z+.12),rot?bark:r()<.55?moss:color(0x89934c))
      }
    }
    for(const s of [-1,1]){
      if(s===1&&Math.abs(d-350)<9)continue
      const x=(edge+2)*s
      if(d%2===0){
        const h=.92+r()*2.35
        b.stamp(rock,v(x,y(d)-.21,-d),v(2.89,h,3.32),iron)
        if(!rot)b.stamp(rock,v(x,y(d)+h*.62,-d),v(2.48,.48,2.77),moss)
        if(d%6===0)b.rod(v(x-s*1.54,y(d),-d),v(x-1.63*s,y(d+4)+.62,-d-4),.4,bark,.7)
      }
      if(d%3===0)tree(x+r()*s,d,rot?2:r()<.54?0:1,d>540?2:1)
      if(d%4===0)tree(x+s*(5+r()*10),d,rot?2:1,1.48)
      if(d>159&&d<287&&d%3===0){
        b.stamp(rock,v(s*2,y(d),-d),v(5.7,3+r()*5,6),stone);tree(s*4,d,0,1.36)
      }
      if(d%8===0&&d<159){
        b.pillar(6*s,y(d),-d,.12,1.24,wood)
        b.rod(v(6*s,y(d)+.87,-d),v(6*s,y(d+6)+.2,-d-6),.082,bark)
      }
      if((rot||d>331&&d%3===0)&&d%2===0){
        const a=v(x,y(d)+2,-d),end=v(x-s*(2+r()*4),y(d)+.12,-d)
        b.rod(a,end,.62,bark,.03)
        gl.rod(a.clone().add(v(0,.56,0)),end,.054,color(0xc06cff),.12)
      }
    }
    if(d%12===0)for(const s of [-1,1])b.pillar(s*47,-4,-d,18,17+r()*27,iron,0,6)
  }
  landmarks(b,gl,inside)
  b.finish(group,surface('ashlar'),true)
  if(gl.xyz.length)gl.finish(group,glow)
  const undergrowth=plants.finish(group,solid)
  instances.forEach((list,i)=>{
    if(!list.length)return
    const m=new T.InstancedMesh(forms[i],branches,list.length)
    list.forEach((t,j)=>m.setMatrixAt(j,t));m.castShadow=true;group.add(m)
  })
  return {group,undergrowth}
}

export class Grove{
  root=new T.Group()
  forms=[oak(0),oak(1),oak(2)]
  chunks=new Map<number,ReturnType<typeof chunk>>()
  barriers=new Map<number,T.Group>()
  things=new Map<typeof objects[number],T.Group>()
  private fireMarkers:T.Object3D[]=[]
  halo=radialMap()
  water=new T.Group()
  columns=new T.Group()
  blight=new T.Group()
  peaks=new T.Group()
  rays=new T.Group()
  light=new T.PointLight(0xff9037,8,8)
  constructor(){
    const b=new Batch(),g=new Batch()
    for(const o of pillars){
      b.place(o.x,0,o.z)
      b.pillar(0,0,0,1.35,.61,stone);b.pillar(0,.6,0,1,6,iron,.8)
      b.pillar(0,6.5,0,1.27,.62,stone)
    }
    b.finish(this.columns,solid,true)
    const sacred=new T.Mesh(this.forms[2],solid)
    sacred.scale.set(8,3.63,8);sacred.position.set(0,-1,-587);sacred.castShadow=true
    for(let i=0;i<26;i++){
      g.place(0,0,-587,twopi*i/26)
      g.rod(v(1,22,0),v(0,3,5),.29,color(0x9030ff),.45)
      g.rod(v(0,3,5),v(0,.2,13+i%6),.13,color(0xeb78ff),.1)
    }
    g.finish(this.blight,glow)
    this.root.add(sacred,this.columns,this.blight,this.light,this.water)
    const hills=new Batch()
    for(let j=0;j<50;j++){
      const a=j*twopi/50
      hills.place(0,-12,0,a)
      hills.pillar(0,0,-78,14,21+6*Math.cos(j*1.92),color(0x496678),0,5)
      hills.pillar(0,0,-92,21,26+10*Math.sin(j*1.37),color(0x7893a3),0,5)
    }
    hills.finish(this.peaks,new T.MeshBasicMaterial({vertexColors:true,fog:false}))
    this.root.add(this.peaks)
    const shafts=new Batch()
    for(let j=0;j<8;j++){
      const x=Math.cos(j*4)*7,z=Math.sin(4.54*j)*14
      shafts.rod(v(x-3,0,z),v(x+4,14,z-8),.51+j*.21,color(0x99d3ff),.14,8)
    }
    shafts.finish(this.rays,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.045,depthWrite:false,blending:T.AdditiveBlending}))
    this.root.add(this.rays)
    const w=new Batch()
    for(let i=-24;i<=24;i++)w.pillar(16+.25*Math.sin(i),y(350)-1,-350+i*.26,.23,9,color(i%3?0x7fd4e5:0xe3ffff),.5,4)
    w.finish(this.water,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.49,depthWrite:false}))
    for(const o of objects){
      const group=new T.Group(),b=new Batch(),g=new Batch()
      group.position.set(o.x,y(-o.z),o.z)
      this.things.set(o,group);this.root.add(group)
      const k=o.kind
      if(k==='fire'){
        for(let j=0;j<9;j++){
          b.place(0,0,0,j*twopi/9)
          b.stamp(rock,v(0,.1,.62),v(.32,.26,.32),stone)
          b.rod(v(0,0,.56),v(.12,.52,-.1),.1,bark)
          g.pillar(.21*Math.cos(j),.23,.18*Math.sin(j),.16,.61+.36*Math.cos(j*2),color(j%2?0xff9625:0xffe294),0,5)
        }
        const halo=new T.Sprite(new T.SpriteMaterial({color:0xff7714,map:this.halo,blending:T.AdditiveBlending,depthWrite:false}))
        halo.position.y=.63;halo.scale.setScalar(3);group.add(halo)
      }else if(k==='survivor'||k==='merchant'){
        const cloth=k==='merchant'?color(0x9c4021):color(0x3f6456)
        b.pillar(0,.05,0,.43,1.34,cloth,.58,12)
        b.pillar(0,.87,0,.34,.14,bark);b.box(0,.95,.31,.15,.13,.06,gold)
        b.stamp(rock,v(0,1.58,0),v(.34,.42,.32),cloth)
        b.stamp(rock,v(0,1.54,.18),v(.227,.28,.18),color(0x301f19))
        for(const s of [-1,1]){
          b.rod(v(s*.23,1.26,0),v(s*.4,.93,.22),.15,cloth)
          b.rod(v(s*.4,.93,.22),v(s*.2,1.1,.43),.11,bark)
          g.box(.08*s,1.61,.33,.046,.022,.034,gold)
        }
        if(k==='merchant'){
          b.box(0,1,-.39,.74,1.43,.58,bark);b.rod(v(-.59,1.67,-.42),v(.59,1.67,-.42),.22,wood)
          b.pillar(.51,0,.28,.04,2.26,wood);g.stamp(rock,v(.51,2.13,.28),v(.11,.25,.11),gold)
        }
      }else{
        b.box(0,.35,0,1.32,.7,.83,k==='shrine'?iron:wood)
        for(const s of [-1,1])b.box(s*.49,.37,0,.09,.77,.88,gold)
        if(k==='letter')b.box(0,.73,0,.58,.013,.44,color(0xffe4bc),0,.28)
        else b.box(0,.42,.44,.15,.21,.05,gold)
      }
      const marker=k==='fire'?new Batch():g
      marker.stamp(new T.OctahedronGeometry(),v(0,k==='survivor'||k==='merchant'?2.37:1.27,0),v(.087,.166,.087),color(0xffda67))
      if(marker!==g)this.fireMarkers.push(marker.finish(group,glow))
      b.finish(group,solid,true);g.finish(group,glow)
    }
  }
  update(f:Forest,d:number,t:number,low:boolean,resting=false){
    for(const marker of this.fireMarkers)marker.visible=!resting
    wind.value=t
    this.peaks.position.z=-d
    this.rays.position.set(.55*Math.sin(.4*t),y(d),-Math.round(d/22)*22)
    this.rays.visible=!low&&d<420
    this.peaks.visible=f.film?.kind!=='seal'||t<9
    const range=low?36:54
    for(let k=24;k<=576;k+=24){
      const delta=Math.abs(k+12-d)
      let c=this.chunks.get(k)
      if(c&&delta>range+46){
        this.root.remove(c.group)
        for(const child of c.group.children){
          if(child instanceof T.InstancedMesh)child.dispose()
          else if(child instanceof T.Mesh)child.geometry.dispose()
        }
        this.chunks.delete(k);continue
      }
      if(delta<range+12&&!c){c=chunk(k,this.forms);this.chunks.set(k,c);this.root.add(c.group)}
      if(c){c.group.visible=delta<range+12;c.undergrowth.visible=delta<(low?21:36)}
    }
    this.water.position.x=.12*Math.sin(5*t)
    this.water.scale.y=1+.037*Math.cos(8*t)
    this.columns.position.y=f.guardian.broken?-6.6*smooth((t-f.guardian.collapse)/.6):0
    this.blight.visible=f.film?.kind!=='seal'||t<4
    for(const [o,node] of this.things){
      node.visible=Math.abs(-o.z-d)<range&&(!f.data.claimed.includes(o.kind)||['survivor','letter','shrine'].includes(o.kind))
      if(o.kind==='fire'&&Math.abs(-o.z-d)<20){
        this.light.position.copy(node.position);this.light.position.y+=1;this.light.intensity=13+2*Math.sin(t*15)
        node.children.at(-1)!.scale.y=1+.17*Math.sin(t*12)
      }
    }
    for(const node of this.barriers.values())node.visible=false
    for(const wall of f.barriers){
      const u=-wall.z
      if(Math.abs(u-d)>range)continue
      let node=this.barriers.get(u)
      if(!node){
        node=new T.Group();this.root.add(node);this.barriers.set(u,node)
        const b=new Batch(),g=new Batch()
        for(let x=-span(u);x<span(u);x+=.52){
          const top=v(x+Math.cos(x),1.72+Math.sin(x*3)*.77,0)
          b.rod(v(x,-.37,0),top,.42,bark,0,6)
          g.rod(v(x,.1,.32),top,.043,color(0xd088ff),0,4)
        }
        b.finish(node,solid);g.finish(node,glow);node.position.set(0,y(u),-u)
      }
      node.visible=true
    }
  }
}
