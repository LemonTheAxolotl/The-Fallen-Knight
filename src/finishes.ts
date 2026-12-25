import * as THREE from 'three'

// R = low-frequency pitting, G = scratches, B = grain, A = interlocking mail.
// This single local texture supplies the whole harness without splitting each
// bone into a dozen material groups for buckles, steel, leather and undercloth.
const size=256
const surface=new Uint8Array(size*size*4)
let seed=94933
function random(){
  seed=(1664525*seed+1013904223)>>>0
  return seed/4294967296
}
const grain=Float32Array.from({length:size*size},random)
function noise(x:number,y:number,period:number){
  const i=Math.floor(x/period), j=Math.floor(y/period), u=x/period-i, v=y/period-j
  const n=(a:number,b:number)=>grain[(a%(size/period))+(b%(size/period))*size]
  return ((1-u)*n(i,j)+u*n(i+1,j))*(1-v)+((1-u)*n(i,j+1)+u*n(i+1,j+1))*v
}
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4
  const stains=.39*noise(x,y,32)+.31*noise(x,y,16)+.16*noise(x,y,8)+.14*noise(x,y,4)
  surface[i]=255*stains
  surface[i+2]=255*grain[i/4]
  const offset=(Math.floor(y/4)%2)*4
  const u=((x+offset)%8)-3.5, v=(y%4)-1.5
  surface[i+3]=Math.hypot(u,v*1.21)<2?22:v<0?195:92
}
for(let i=0;i<574;i++){
  const x=random()*size,y=random()*size,a=random()*5.2,len=2+random()**3*42
  for(let j=0;j<len;j++){
    const u=Math.floor(x+j*Math.cos(a)+size)%size, v=Math.floor(y+j*Math.sin(a)+size)%size
    surface[(v*size+u)*4+1]=85+random()*169
  }
}
const wear=new THREE.DataTexture(surface,size,size)
wear.wrapS=wear.wrapT=THREE.RepeatWrapping
wear.magFilter=THREE.LinearFilter
wear.minFilter=THREE.LinearMipmapLinearFilter
wear.generateMipmaps=wear.needsUpdate=true

export function harness() {
  const material=new THREE.MeshStandardMaterial({
    vertexColors:true, side:THREE.DoubleSide, metalness:.87, roughness:.39
  })
  material.onBeforeCompile=shader=>{
    shader.uniforms.patina={value:wear}
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float finish; varying vec3 treatment;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntreatment=vec3(uv, finish);')
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform sampler2D patina; varying vec3 treatment;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec4 wear = texture2D(patina, treatment.xy);
        float substrate = treatment.z;
        float polish = 0.0;
        float metal = metalness;
        float pits = (wear.r-.5)*.59 + (wear.b-.5)*.13;
        float value = 1. + pits + wear.g*.27;
        if(substrate>.5 && substrate<1.5){ polish=-.09; metal=.95; }
        if(substrate>1.5 && substrate<2.5){ polish=.06; metal=.79; }
        if(substrate>2.5){ metal=0.; polish=.25; }
        if(substrate>3.5 && substrate<4.5){ polish=.49; value=1. + pits*.49; }
        if(substrate>4.5 && substrate<5.5){ metal=.78; polish=.063; value=.36+wear.a*1.47; }
        if(substrate>5.5){ polish=.32; value+=wear.g*.42; }
        diffuseColor.rgb*=value;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+polish+pits*.57-wear.g*.067,.235,.94);`)
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=metal;')
  }
  return material
}

// Unwrap each triangle on its least foreshortened plane. The maps live in
// rest space, so scratches stay on the surface as each plate moves.
export function unwrap(g:THREE.BufferGeometry) {
  const positions=g.getAttribute('position')
  const normals=g.getAttribute('normal')
  const finish=g.getAttribute('finish')
  const uv=new Float32Array(positions.count*2)
  for(let i=0;i<positions.count;i+=3){
    const x=Math.abs(normals.getX(i)), y=Math.abs(normals.getY(i)), z=Math.abs(normals.getZ(i))
    const kind=finish.getX(i)
    for(let j=i;j<i+3;j++){
      const u=x>z?positions.getZ(j):positions.getX(j)
      const v=y>Math.max(x,z)?(x>z?positions.getX(j):positions.getZ(j)):positions.getY(j)
      uv[2*j]=u*(kind===6?5.36:2.41)
      uv[2*j+1]=v*(kind===6?.38:2.41)
    }
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
}
