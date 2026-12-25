import * as THREE from 'three'
import { unwrap } from './finishes.ts'

// Retain the original faceted potion model and its material attributes.
type P = [number, number, number]
type Ring = [height:number, radius:number, depth:number, z?:number, x?:number]
const tau=Math.PI*2, brass=0xaa7a45, leather=0x583a30

class Forge {
  vertices:number[]=[]
  colors:number[]=[]
  tri(a:P,b:P,c:P,h:number) {
    const t=new THREE.Color(h)
    this.vertices.push(...a,...b,...c)
    for(let i=0;i<3;i++) this.colors.push(t.r,t.g,t.b)
  }
  quad(a:P,b:P,c:P,d:P,h:number) {
    this.tri(a,b,d,h); this.tri(b,c,d,h)
  }
  // Horizontal rings, with independent front and side offsets for tapered pieces.
  lathe(col:number|number[], rings:Ring[], n=10, phase=0) {
    const at=([y,w,d,z=0,x=0]:Ring,i:number):P=>
      [x+w*Math.sin(i*tau/n+phase),y,z+d*Math.cos(i*tau/n+phase)]
    const hue=(j:number)=>typeof col==='number'?col:col[j%col.length]
    for(let j=1;j<rings.length;j++) {
      const a=rings[j-1], b=rings[j]
      for(let i=0;i<n;i++) this.quad(at(a,i),at(a,i+1),at(b,i+1),at(b,i),hue(j-1))
    }
    for(let i=1;i<n-1;i++) {
      const end=rings.length-1
      this.tri(at(rings[0],0),at(rings[0],i+1),at(rings[0],i),hue(0))
      this.tri(at(rings[end],0),at(rings[end],i),at(rings[end],i+1),hue(end-1))
    }
  }
  mesh(mat:THREE.Material, parent:THREE.Object3D) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    if(mat instanceof THREE.MeshStandardMaterial){
      const finish=new Float32Array(this.vertices.length/3)
      for(let i=0;i<finish.length;i++){
        const r=this.colors[i*3],g=this.colors[i*3+1],b=this.colors[i*3+2]
        finish[i]=r>g*1.35?r>.29?2:3:g>r*1.25||r+g+b<.05?4:0
      }
      g.setAttribute('finish',new THREE.BufferAttribute(finish,1))
      unwrap(g)
    }
    const m=new THREE.Mesh(g,mat)
    m.castShadow=true
    parent.add(m)
    return m
  }
}

export function vial() {
  const m=new Forge()
  m.lathe([brass,0xb32733,0xe74136,brass,leather], [[-.058,.042,.042],[0,.077,.077],
    [.109,.074,.074],[.141,.036,.036],[.173,.04,.04],[.191,.027,.027]],8)
  return m
}

