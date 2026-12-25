import * as T from 'three'

// Packed limestone detail. R is the mineral colour, GB the tangent slope,
// A the depth of small fractures. The mip chain filters grit at grazing angles.
function aggregate(rand: () => number) {
  const n = 384, size = n*n
  const field = new Float32Array(size), crack = new Float32Array(size)
  const at = (x:number,z:number) => ((z+n)%n)*n + (x+n)%n
  for (let grid=6;grid<=n;grid*=2) {
    const cells = Float32Array.from({length:grid*grid}, () => rand()-.5)
    const value = (x:number,z:number) => cells[(z%grid)*grid+x%grid]
    const gain = grid===n ? .29 : .31
    for(let z=0;z<n;z++) for(let x=0;x<n;x++) {
      const u=x*grid/n, v=z*grid/n, i=Math.floor(u), j=Math.floor(v)
      const a=u-i,b=v-j
      field[z*n+x]+=gain*((1-b)*((1-a)*value(i,j)+a*value(i+1,j))+
        b*((1-a)*value(i,j+1)+a*value(i+1,j+1)))
    }
  }
  function split(x:number,z:number,angle:number,length:number,width:number) {
    const direction = angle
    for(let i=0;i<length;i++) {
      if(i%5===0) angle=direction+(rand()-.5)*1.5
      if(width>.83 && rand()<.021)
        split(x,z,angle+(rand()>.5?.82:-.82),length*.37,.59)
      const r=width*(1-.66*i/length)
      for(let j=Math.floor(z)-1;j<=z+1;j++) for(let k=Math.floor(x)-1;k<=x+1;k++) {
        const id=at(k,j)
        crack[id]=Math.max(crack[id],1-Math.hypot(k-x,j-z)/(r+.36))
      }
      x+=.76*Math.cos(angle)
      z+=.76*Math.sin(angle)
    }
  }
  for(let i=0;i<12;i++) split(rand()*n,rand()*n,rand()*6.28,46+rand()*151,1.41)
  for(let i=0;i<size;i++) {
    field[i]-=.52*crack[i]
    if(rand()<.027) field[i]-=.28
  }
  const pixels=new Uint8Array(size*4)
  const byte=(x:number) => Math.min(255,Math.max(0,Math.round(x*255)))
  for(let z=0;z<n;z++) for(let x=0;x<n;x++){
    const i=z*n+x
    pixels[i*4]=byte(.52+field[i])
    pixels[i*4+1]=byte(.5+.88*(field[at(x-1,z)]-field[at(x+1,z)]))
    pixels[i*4+2]=byte(.5+.88*(field[at(x,z-1)]-field[at(x,z+1)]))
    pixels[i*4+3]=byte(crack[i])
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true
  tex.anisotropy=2
  tex.needsUpdate=true
  return tex
}

function stone(noise:T.Texture,detail:T.Texture,puddles:T.Texture,flames:T.Vector3[],clock:{value:number}) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.75})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.aggregateMap={value:detail}
    shader.uniforms.dampMap={value:noise}
    shader.uniforms.puddles={value:puddles}
    shader.uniforms.rainTime=clock
    shader.uniforms.flames={value:flames.length ? flames : [new T.Vector3(0,100,0)]}
    shader.vertexShader='attribute vec2 stoneData; varying vec3 pavingPoint; varying vec2 finishData;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        pavingPoint=position;
        finishData=stoneData;
      `)
    shader.fragmentShader=`
      varying vec3 pavingPoint;
      varying vec2 finishData;
      uniform sampler2D aggregateMap;
      uniform sampler2D dampMap;
      uniform sampler2D puddles;
      uniform float rainTime;
      uniform vec3 flames[${Math.max(flames.length,1)}];
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 p=pavingPoint.xz;
      vec2 grainUV=p*.47+vec2(finishData.x,finishData.x*3.07);
      vec4 chips=texture2D(aggregateMap,grainUV);
      vec4 strata=texture2D(aggregateMap,vec2(-p.y,p.x)*.133+finishData.x);
      vec2 skew=mat2(.86,.51,-.51,.86)*p;
      float broad=texture2D(dampMap,skew*.00171).r;
      float rain=texture2D(dampMap,p*.0053).r;
      float ripple=texture2D(dampMap,skew*vec2(.048,.17)).r;
      float fleck=texture2D(dampMap,p*.91).r;
      float damp=.42*broad+.24*rain+.18*strata.r+.16*chips.r;
      float face=smoothstep(-.87,0.,finishData.y);
      float depth=texture2D(puddles,p/26.+.5).r+.48*(rain-.5)+.27*(broad-.5)+.22*(ripple-.5);
      float pool=smoothstep(.47,.63,depth)*(1.-smoothstep(.008,.022,pavingPoint.y));
      float rim=smoothstep(.32,.47,depth)*(1.-pool);
      float wet=max(pool,max(rim,smoothstep(.31,.72,damp+.09*finishData.y)*face));

      // A polished, scuffed route to the portcullis. Pairs of shallow chain
      // gouges converge near the gate and fade into the undamaged stone.
      float trail=p.x-.22*sin(.46*p.y)-.13*sin(.93*p.y);
      float wear=1.-smoothstep(.7,2.28,abs(trail)+.82*(rain-.5));
      float drag=abs(trail+.045*strata.r-.17*sin(p.y*.8));
      float cut=min(abs(drag-.61),abs(drag-.694));
      float score=(1.-smoothstep(.005,.022+fwidth(p.x),cut))*
        smoothstep(.16,.57,rain+.33*chips.r-.08)*(.35+.65*(1.-smoothstep(-10.,-1.,p.y)));
      float groove=(score+1.21*chips.a)*(1.-pool);
      float stoneValue=.95+.74*(chips.r-.5)+.61*(strata.r-.5)+.23*(fleck-.5)+.2*(rain-.5);
      stoneValue*=1.+.09*wear-.24*wet-.38*rim-.59*groove;
      diffuseColor.rgb=mix(diffuseColor.rgb*max(.105,stoneValue),vec3(.009,.014,.019),pool*.89);
      roughnessFactor=mix(.87-.38*wet-.09*wear+.2*(chips.r-.5),.112+.064*ripple,pool);
      roughnessFactor=clamp(roughnessFactor+.13*groove,.105,.96);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 slope=(chips.gb-.5)+.55*vec2(strata.b-.5,.5-strata.g);
      vec3 tilt=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
      vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.);
      // Each patch of water catches an occasional drop. The ripple moves
      // with arena time and needs neither particles nor an extra draw.
      float ring=0.;
      if(pool>.05) {
        vec2 location=p*.53+vec2(.84,.66);
        float seed=dot(floor(location),vec2(.618,.372));
        float cycle=seed+rainTime*.32;
        float age=fract(cycle)*4.4;
        vec2 offset=fract(vec2(.366,.732)*floor(cycle)+seed*vec2(6.34,2.78))-.5;
        vec2 delta=(fract(location)-.5)*1.887-offset;
        float radius=length(delta);
        float crest=radius-.283*age;
        ring=(1.-smoothstep(.003,.019,abs(crest)))*(1.-smoothstep(.16,.92,age))*pool;
        tilt+=mat3(viewMatrix)*vec3(delta.x,0.,delta.y)*(.86*ring/max(.1,radius));
      }
      // The water surface also masks the bevel's geometric specular AA.
      nonPerturbedNormal=mix(nonPerturbedNormal,up,pool);
      normal=normalize(nonPerturbedNormal+tilt*mix(.62,.103,pool));
    `).replace('#include <opaque_fragment>',`
      // Restrict the sky sheen to directions that clear the surrounding wall.
      // A rough reflection ray also catches the tiny local flame cores.
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      vec3 ray=reflect(normalize(pavingPoint-cameraPosition),worldN);
      vec2 walls=(12.4-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.001));
      float aperture=smoothstep(4.,8.,ray.y*min(walls.x,walls.y));
      float shine=max(pool,face*mix(.10,1.,wet)*.35);
      if (pool>.001) {
        // The distant steel probe has no parallax. Trace the four near wall
        // profiles in the water only, preserving the portcullis silhouette.
        vec3 flatRay=normalize(vec3(p.x-cameraPosition.x,cameraPosition.y,p.y-cameraPosition.z));
        vec3 waterRay=mix(flatRay,ray,.23);
        vec2 span=(12.7-sign(waterRay.xz)*p)/max(abs(waterRay.xz),vec2(.001));
        vec3 hit=vec3(p.x,0.,p.y)+waterRay*min(span.x,span.y);
        float side=span.x<span.y?hit.z:hit.x;
        float h=hit.y+.125*(ripple-.5);
        float gate=step(hit.z,-12.69);
        float crenel=smoothstep(.13,.23,abs(fract(side*.885)-.5));
        float height=mix(5.21+.42*cos(side*.68),side<0.?6.31:4.38,gate);
        float tower=1.-smoothstep(.84,1.07,abs(abs(side)-3.54));
        height=mix(height,mix(6.15,8.14,tower),gate*(1.-smoothstep(4.37,4.65,abs(side))));
        float sky=smoothstep(-.12,.12,h-height-.51*crenel);
        float throat=length(vec2(side,max(0.,h-3.12)));
        float bars=smoothstep(.075,.23,abs(fract(side*3.125)-.5));
        float throughGate=gate*(1.-smoothstep(2.11,2.28,throat))*(.31+.69*bars);
        aperture=mix(aperture,sky,pool);
        outgoingLight*=1.-.47*pool*(1.-sky);
        outgoingLight+=pool*(vec3(.018,.029,.048)*sky+vec3(.053,.089,.125)*throughGate+.005);
      }
      float glint=0.;
      for(int i=0;i<${Math.max(1,flames.length)};i++) {
        vec3 lamp=flames[i]-pavingPoint;
        float along=max(0.,dot(ray,lamp));
        vec3 d=ray*along-lamp;
        d.y*=.52;
        float spread=.075+.0038*along*along;
        float response=spread/(spread+dot(d,d));
        glint+=response*response/(1.+.013*along*along);
      }
      outgoingLight+=shine*(vec3(.025,.048,.073)*aperture+
        vec3(.83,.31,.081)*glint*(.55+ripple));
      outgoingLight+=ring*vec3(.048,.061,.072);
      outgoingLight*=1.-.19*groove;
      #include <opaque_fragment>
    `)
  }
  return mat
}

export function paving(scene:T.Scene,_rand:()=>number,noise:T.Texture,flames:T.Vector3[]) {
  // Deliberately independent of the stream used for the rest of the fortress.
  let seed=0x126572a
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const range=(min:number,max:number)=>min+rand()*(max-min)
  const positions:number[]=[],colors:number[]=[],finish:number[]=[],indices:number[]=[]
  function vertex(x:number,y:number,z:number,c:T.Color,shade:number,phase:number,wet:number) {
    positions.push(x,y,z)
    colors.push(c.r*shade,c.g*shade,c.b*shade)
    finish.push(phase,wet)
    return positions.length/3-1
  }
  function quad(a:number,b:number,c:number,d:number) { indices.push(a,b,d,b,c,d) }
  const swales=[
    [-4.7,7.4,1.92,.79],[1.64,5.4,1.31,.81],[-1.6,2.7,1.73,.74],
    [5.1,1.7,.88,1.82],[-8.1,-3.5,1.91,.9],[.72,-3.7,1.44,.55],
    [4.7,-7.45,.8,1.35],[-2.66,-9.5,.68,1.31],[8.7,9.2,1.21,1.96],
    [-10.4,2.1,.77,2.98],[10.53,-1.78,.84,2.29],[-.86,10.4,2.34,1.11],
  ]
  function depression(x:number,z:number) {
    let wet=0
    for(const [u,v,w,h] of swales) wet=Math.max(wet,1.06-.44*(((x-u)/w)**2+((z-v)/h)**2))
    return wet
  }
  // The waterline is world-space, independent of the stone boundaries. This
  // lets water fill a raked joint and continue onto the shoulders of both slabs.
  const water=new Uint8Array(256*256)
  for(let i=0;i<water.length;i++) {
    const x=((i%256+.5)/256-.5)*26,z=((Math.floor(i/256)+.5)/256-.5)*26
    const wet=depression(x+.31*Math.sin(z*2.8+x*1.3),z+.35*Math.sin(1.87*x-z*1.6))
    const erosion=.156*Math.sin(7.2*x-1.9*z)*Math.cos(z*4.67)+.112*Math.sin(8.65*z-4.1*x)
      +.094*Math.cos(z*17.85+x*7.1)*Math.sin(x*14.83)+.066*Math.cos(18.45*x-z*21.9)
    water[i]=Math.max(0,Math.min(255,(wet*.94+erosion*Math.min(1,wet*3))*255))
  }
  const puddles=new T.DataTexture(water,256,256,T.RedFormat)
  puddles.magFilter=puddles.minFilter=T.LinearFilter
  puddles.needsUpdate=true
  function warpX(x:number,z:number) { return x+.066*Math.sin(1.17*z+.4*x)+.032*Math.cos(.9*z-.52*x) }
  function warpZ(x:number,z:number) { return z+.089*Math.cos(1.23*x+.58*z)+.071*Math.sin(.9*x-.36*z) }

  // A chipped eight-sided perimeter, a continuous worn bevel and a slightly
  // crowned centre. Shared edge normals keep chips rounded at boot height.
  function block(x:number,z:number,w:number,d:number,curb?:number,repair=false) {
    const raised=curb!==undefined, a=x+w/2,b=z+d/2
    const wet=raised?0:depression(a,b)
    const top=curb ?? range(-.003,.002)-wet*.008
    const phase=rand()*4
    const tint=new T.Color(0x555b5f).lerp(new T.Color(0x605e57),rand()**2*.72)
    const border=Math.max(Math.abs(a),Math.abs(b))
    tint.multiplyScalar(range(.49,1.16)*(repair?.83:1)*(raised?.87:1-.24*Math.max(0,border-10.6)/1.4))
    const topX=range(-.014,.014),topZ=range(-.014,.014)
    const size=()=>Math.min(w,d)*(.018+rand()**3*.219)
    const outline=[[0,size()],[0,d-size()],[size(),d],[w-size(),d],[w,d-size()],[w,size()],[w-size(),0],[size(),0]]
    let pieces=[outline]
    if(!raised && !repair && rand()<.122) {
      const left=range(.25,.75),right=1-left
      const l=[0,d*left],r=[w,d*right],kink=[w*range(.33,.58),d*range(.42,.58)]
      pieces=[
        [outline[0],l,kink,r,...outline.slice(5)],
        [l,...outline.slice(1,5),r,kink],
      ]
    }
    for(const piece of pieces) lay(piece)
    function lay(piece:number[][]) {
      const count=piece.length
      const cx=piece.reduce((sum,p)=>sum+p[0],0)/count,cz=piece.reduce((sum,p)=>sum+p[1],0)/count
      const mid=vertex(raised?a:warpX(x+cx,z+cz),top+.001,raised?b:warpZ(x+cx,z+cz),tint,1,phase,wet)
      const surface:number[]=[],edge:number[]=[],base:number[]=[]
      for(const [u,v] of piece) {
        const length=Math.max(Math.abs(cx-u),Math.abs(cz-v),.005)
        const sx=(cx-u)/length,sz=(cz-v)/length
        const px=x+u, pz=z+v
        const ox=(raised?px:warpX(px,pz)) + sx*range(.001,.003)
        const oz=(raised?pz:warpZ(px,pz)) + sz*range(.001,.003)
        const width=range(.007,.019)*(rand()<.135?1.96:1)
        const y=top+topX*(u-w*.5)*.38+topZ*(v-d*.5)*.38
        surface.push(vertex(ox+sx*width,y,oz+sz*width,tint,range(.66,1.01),phase,wet))
        edge.push(vertex(ox,y-range(.009,.018),oz,tint,.34,phase,-1))
        if (raised) base.push(vertex(ox,-.08,oz,tint,.39,phase,-1))
      }
      for(let j=0;j<count;j++) {
        const k=(j+1)%count
        indices.push(surface[j],surface[k],mid)
        quad(edge[j],edge[k],surface[k],surface[j])
        if(raised) quad(base[j],base[k],edge[k],edge[j])
      }
    }
  }
  function slab(x:number,z:number,w:number,d:number,y:number,c:number,wet=-1) {
    const col=new T.Color(c)
    const i=vertex(x,y,z,col,1,0,wet)
    vertex(x,y,z+d,col,1,0,wet)
    vertex(x+w,y,z+d,col,1,0,wet)
    vertex(x+w,y,z,col,1,0,wet)
    quad(i,i+1,i+2,i+3)
  }
  slab(-14,-14,28,28,-.034,0x292c2c)
  // Short courses, staggered between repairs. Some stones span two courses.
  function row(x:number,z:number,w:number,d:number) {
    const end=x+w
    while(x<end-.001) {
      let width=Math.min(end-x,range(.35,.65)+(rand()<.08?.22:0))
      if(end-x-width<.29) width=end-x
      if(rand()<.075 && width>.44) {
        const cut=range(.35,.61)*d
        block(x,z,width,cut,undefined,true)
        block(x,z+cut,width,d-cut,undefined,true)
      } else block(x,z,width,d)
      x+=width
    }
  }
  for(let z=-12;z<11.999;) {
    let d=Math.min(12-z,range(.74,.98))
    if(12-z-d<.56) d=12-z
    let x=-11.06
    while(x<11.999) {
      const full=rand()<.17
      let w=full?range(.38,.59):range(1.17,2.81)
      if(12-x-w<.43) w=12-x
      if(full) block(x,z,w,d)
      else {
        const cut=range(.423,.577)*d
        row(x,z,w,cut)
        row(x,z+cut,w,d-cut)
      }
      x+=w
    }
    block(-12,z,.6,d)
    z+=d
  }
  // Sunken runnel along the west wall. Narrow bridging bars, broken into
  // sections, sit just below the ground. Gameplay retains its level floor.
  slab(-11.51,-12,.58,24,-.029,0x333b39,1)
  for(const z of [-10.1,-6.9,-1.7,4.5,8.1,10.8]) {
    for(let i=0;i<8;i++) slab(-11.45,z+i*.071,.44,.031,-.006,0x262a29)
    for(const x of [-11.39,-11.132]) slab(x,z-.02,.034,.56,-.005,0x363633)
  }
  for(const sign of [-1,1]) {
    for(let x=-12;x<11.999;){
      let w=Math.min(12-x,range(.53,1.14))
      if(12-x-w<.37) w=12-x
      const gate=sign<0 && x<2.42 && x+w>-2.42
      block(x,sign<0?-13.59:11.98,w,1.61,gate?-.002:range(.145,.17))
      block(sign<0?-13.59:11.98,x,1.61,w,range(.145,.17))
      x+=w
    }
  }
  // Loose chips collect where feet do not sweep them away.
  for(let i=0;i<1510;i++) {
    const angle=Math.floor(rand()*4)*Math.PI/2
    const u=range(-11.96,11.96),v=11.97-rand()**2*1.63
    const x=Math.cos(angle)*u-Math.sin(angle)*v,z=Math.cos(angle)*v+Math.sin(angle)*u
    if(x>-11.47 && x<-11.01) continue
    const r=.007+rand()**3*.052, col=new T.Color(rand()<.32?0x594738:0x4b5050)
    col.multiplyScalar(range(.36,1.38))
    const p=vertex(x,-.002+.52*r,z,col,1,0,-1)
    for(let j=0;j<5;j++) {
      const theta=j*Math.PI*.4+u
      vertex(x+Math.sin(theta)*r,-.004,z+Math.cos(theta)*r*.83,col,.42,0,-1)
    }
    for(let j=0;j<5;j++) indices.push(p,p+1+j,p+1+(j+1)%5)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('stoneData',new T.Float32BufferAttribute(finish,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const clock={value:0}
  const mesh=new T.Mesh(geo,stone(noise,aggregate(rand),puddles,flames,clock))
  mesh.receiveShadow=true
  mesh.name='Ironhold • limestone paving'
  scene.add(mesh)
  return (time:number)=>{ clock.value=time }
}
