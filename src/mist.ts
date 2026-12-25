import * as THREE from 'three'

// Thin banks near the cold stones at the outer edge of the yard. Geometry is
// static. Both wind layers share one noise tile, and no effect follows the lens.
function vapor() {
  let seed=8617
  const n=256, height=new Float32Array(n*n)
  for(let grid=4;grid<=n;grid*=2){
    const field=Float32Array.from({length:grid**2},()=>((seed=Math.imul(seed,16807)>>>0)/4294967296))
    const f=(x:number,y:number)=>field[x%grid+grid*(y%grid)]
    const s=(x:number)=>x*x*(3-2*x)
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const u=i*grid/n,v=j*grid/n,x=Math.floor(u),y=Math.floor(v),a=s(u-x),b=s(v-y)
      height[i+n*j]+=((1-a)*((1-b)*f(x,y)+b*f(x,y+1))+a*((1-b)*f(x+1,y)+b*f(x+1,y+1)))/grid**.69
    }
  }
  const map=new THREE.DataTexture(Uint8Array.from(height,h=>Math.min(255,h*277)),n,n,THREE.RedFormat)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipMapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
export class Mist {
  private time={value:0}
  private geometry=new THREE.BufferGeometry()
  constructor(scene:THREE.Scene){
    const pos:number[]=[],uv:number[]=[],shade:number[]=[],index:number[]=[]
    for(let layer=0;layer<2;layer++)for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
      const band=(x:number,z:number,width:number,h:number,intensity:number)=>{
        const base=pos.length/3
        for(const u of [0,1])for(const v of [0,1]){
          const l=x+(u-.5)*width, d=z+.08*v
          pos.push(l*c+d*s,-.08+v*h,d*c-l*s)
          uv.push(u,v)
          shade.push(intensity, (layer+1)*.34+.53*side)
        }
        index.push(base,base+2,base+3,base,base+3,base+1)
      }
      if(!layer)band(0,-11.47,29,side===0?2.07:1.31,side===0?.47:.32)
      else band(side%2?-4:5,-9.4,18,1.02,.21)
    }
    const material=new THREE.ShaderMaterial({
      uniforms:{vapor:{value:vapor()},clock:this.time},
      transparent:true,depthWrite:false,side:THREE.DoubleSide,
      vertexShader:`
        attribute vec2 density;
        varying vec4 coord;
        varying float depth;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          depth=-eye.z;
          coord=vec4(uv,density);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        uniform sampler2D vapor;
        uniform float clock;
        varying vec4 coord;
        varying float depth;
        void main(){
          vec2 p=coord.xy*vec2(2.8,.7)+coord.w;
          float wind=clock*.012;
          float a=texture2D(vapor,p+vec2(-wind,wind*.11)).r;
          float b=texture2D(vapor,p*vec2(2.7,1.1)+vec2(wind*.7,0.)).r;
          float m=.63*a+.37*b;
          float opacity=smoothstep(.14,.8,m)*coord.z;
          opacity*=smoothstep(.0,.14,coord.y)*(1.-smoothstep(.14,.71+m*.27,coord.y));
          opacity*=smoothstep(.0,.24,min(coord.x,1.-coord.x))*smoothstep(3.,9.,depth);
          gl_FragColor=vec4(.33,.43,.54,opacity);
          #include <colorspace_fragment>
        }`
    })
    material.forceSinglePass=true
    this.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    this.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    this.geometry.setAttribute('density',new THREE.Float32BufferAttribute(shade,2))
    this.geometry.setIndex(index)
    scene.add(new THREE.Mesh(this.geometry,material))
  }
  setLow(low:boolean){this.geometry.setDrawRange(0,low?24:48)}
  advance(dt:number){this.time.value+=dt}
}
