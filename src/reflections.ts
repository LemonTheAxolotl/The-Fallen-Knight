import * as THREE from 'three'

// The courtyard as seen in the planes of the harness. Bake a small linear HDR
// probe at load time. Keeping it in world space lets a rotating edge sweep
// through the cold gaps in the parapet and the warmer light below the arches.
export function reflectSky(scene:THREE.Scene, renderer:THREE.WebGLRenderer,compact=false) {
  const width=compact?256:512, height=width/2, buffer=new Uint16Array(width*height*4)
  const half=THREE.DataUtils.toHalfFloat
  const glow=(x:number,w:number)=>Math.exp(-(x*x)/(w*w))
  const braziers=[-2.71,-1.97,-1.29,-.38,.53,1.24,2.72]
  for(let i=0;i<width;i++){
    const a=((i+.5)/width-.5)*Math.PI*2
    const x=Math.cos(a),z=Math.sin(a)
    const merlon=Math.cos(41*a)>.2?.065:0
    const wall=.245+.11*Math.abs(Math.sin(3*a))+(Math.cos(7*a)>.65?.21:0)+merlon
    const fires=braziers.reduce((s,b)=>s+glow(a-b,.038),0)
    for(let j=0;j<height;j++){
      const b=((j+.5)/height-.5)*Math.PI
      const pos=(j*width+i)*4
      let blue=0,warm=0
      if(b>wall){
        const cloud=.6+.13*Math.sin(a*7+b*11)+.16*Math.sin(a*3-b*24)+.25*glow(b-.5,.18)
        const breakInCloud=2.8*glow(a+1.18,.74)*glow(b-.72,.31)
        const sun=13*glow(a+1.12,.11)*glow(b-.8,.105)
        blue=cloud+breakInCloud+sun+1.9*glow(a-1.85,.74)*glow(b-.49,.12)
      }else if(b>-.13){
        blue=.045+.02*Math.sin(a*16)+.072*glow(b-wall,.04)
        warm=fires*(7*glow(b-.1,.032)+1.25*glow(b-.12,.1))
      }else{
        blue=.045+.066*(1+Math.cos(a*9+b*19))*glow(b+.27,.175)
        warm=fires*.78*glow(b+.24,.13)
      }
      buffer[pos]=half(blue*.71+warm)
      buffer[pos+1]=half(blue*.84+warm*.42)
      buffer[pos+2]=half(blue+warm*.12)
      buffer[pos+3]=half(1)
    }
  }
  const sky=new THREE.DataTexture(buffer,width,height,THREE.RGBAFormat,THREE.HalfFloatType)
  sky.mapping=THREE.EquirectangularReflectionMapping
  sky.magFilter=sky.minFilter=THREE.LinearFilter
  sky.needsUpdate=true
  const filter=new THREE.PMREMGenerator(renderer)
  const reflection=filter.fromEquirectangular(sky)
  scene.environment=reflection.texture
  scene.environmentIntensity=.85
  sky.dispose()
  filter.dispose()
}
