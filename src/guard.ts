import * as THREE from 'three'
import { unwrap } from './finishes.ts'

type P=[number,number,number]
type Row=[y:number,w:number,d:number,z?:number,x?:number]
type Alloy=[colour:number, finish:number]
const TAU=2*Math.PI, {cos,sin,abs,max,pow}=Math
const steel:Alloy=[0x929797,0], iron:Alloy=[0x656c70,0], bevel:Alloy=[0xafb2ad,1],
  dark:Alloy=[0x474b4c,0], brass:Alloy=[0xa07c49,2], worn:Alloy=[0xc49e65,2],
  leather:Alloy=[0x503426,3], hide:Alloy=[0x312822,3], seam:Alloy=[0x82563e,3],
  wool:Alloy=[0x29282a,4], mail:Alloy=[0x515453,5], voids:Alloy=[0x060707,4],
  petrol:Alloy=[0x254540,4], elm:Alloy=[0x69472e,6], paint:Alloy=[0x304340,6]

// Shaped sections with independent smoothing islands. A rim can catch a hard
// narrow reflection while the dome behind it reads as one hammered surface.
export class Smith {
  xyz:number[]=[]
  rgb:number[]=[]
  surface:number[]=[]
  normals:number[]=[]
  tri(h:Alloy,a:P,b:P,c:P,normal?:P[]) {
    const t=new THREE.Color(h[0])
    this.xyz.push(...a,...b,...c)
    const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), C=new THREE.Vector3(...c)
    const n=B.sub(A).cross(C.sub(A)).normalize().toArray()
    for(let i=0;i<3;i++) {
      this.rgb.push(t.r,t.g,t.b)
      this.surface.push(h[1])
      this.normals.push(...(normal?.[i]??n))
    }
  }
  quad(h:Alloy,a:P,b:P,c:P,d:P){this.tri(h,a,b,d);this.tri(h,b,c,d)}
  sheet(colour:Alloy|Alloy[],rows:P[][],closed=false){
    const last=rows[0].length-1, end=rows.length-1
    const normals=rows.map((row,j)=>row.map((_,i)=>{
      const left=new THREE.Vector3(...row[i===0?(closed?last-1:0):i-1])
      const right=new THREE.Vector3(...row[i===last?(closed?1:last):i+1])
      const bottom=new THREE.Vector3(...rows[max(0,j-1)][i])
      const top=new THREE.Vector3(...rows[Math.min(j+1,end)][i])
      return right.sub(left).cross(top.sub(bottom)).normalize().toArray()
    }))
    for(let j=0;j<end;j++){
      const a=rows[j],b=rows[j+1], u=normals[j],v=normals[j+1]
      const h=Array.isArray(colour[0])?(colour as Alloy[])[j%colour.length]:colour as Alloy
      for(let i=0;i<last;i++) {
        this.tri(h,a[i],a[i+1],b[i],[u[i],u[i+1],v[i]])
        this.tri(h,b[i],a[i+1],b[i+1],[v[i],u[i+1],v[i+1]])
      }
    }
  }
  loft(h:Alloy|Alloy[],rows:Row[],n=16,shape?:(p:P,a:number,j:number)=>P) {
    const pts=rows.map(([y,w,d,z=0,x=0],j)=>Array.from({length:n+1},(_,i)=>{
      const a=i/n*TAU
      const p:P=[x+w*sin(a),y,z+d*cos(a)]
      return shape?shape(p,a,j):p
    }))
    this.sheet(h,pts,true)
    for(let i=1;i<n-1;i++) {
      const f=pts[0],e=pts[rows.length-1]
      this.tri(dark,f[0],f[i+1],f[i])
      this.tri(Array.isArray(h[0])?h[0]:h as Alloy,e[0],e[i],e[i+1])
    }
  }
  spot(h:Alloy,x:number,y:number,z:number,w:number,d=w,b=w,n=8) {
    this.loft(h,[[y-d,w*.24,b*.24,z,x],[y-.43*d,w*.88,b*.88,z,x],
      [y,w,b,z,x],[y+.59*d,w*.812,b*.812,z,x],[y+d,.24*w,.24*b,z,x]],n)
  }
  wire(h:Alloy,a:P,b:P,r:number,n=6) {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b)
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize())
    const at=(p:THREE.Vector3,i:number):P=>new THREE.Vector3(sin(i*TAU/n)*r,0,cos(i*TAU/n)*r)
      .applyQuaternion(q).add(p).toArray()
    this.sheet(h,[start,end].map(p=>Array.from({length:n+1},(_,i)=>at(p,i))),true)
  }
  mesh(material:THREE.Material,parent:THREE.Object3D){
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3))
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3))
    geometry.setAttribute('finish',new THREE.Float32BufferAttribute(this.surface,1))
    unwrap(geometry)
    const m=new THREE.Mesh(geometry,material)
    m.castShadow=m.receiveShadow=true
    parent.add(m)
    return m
  }
}

export function helmet(){
  const m=new Smith()
  const skull=(p:P,a:number):P=>{
    p[1]+=.009*pow(abs(cos(a)),18)
    p[2]+=.004*pow(abs(cos(a)),22)*cos(a)
    return p
  }
  m.loft(steel,[[.025,.113,.126,-.009],[.061,.111,.124,-.011],[.096,.101,.112,-.014],
    [.128,.08,.083,-.017],[.147,.045,.051,-.017],[.154,.019,.023,-.016],[.155,.005,.006,-.016]],32,skull)
  m.loft(voids,[[-.106,.105,.115,-.005],[.041,.109,.122,-.007]],24)
  const nape=([x,y,z]:P,a:number,j:number):P=>[x,y+(j<2?.048:.002)*max(0,cos(a)),z]
  m.loft([iron,steel,steel],[[-.143,.116,.113,-.031],[-.136,.118,.116,-.028],
    [-.069,.112,.122,-.013],[.039,.112,.122,-.01]],28,nape)
  m.loft([dark,bevel,steel],[[.022,.119,.146],[.027,.123,.149],[.031,.122,.15],[.054,.113,.127,-.008]],32,
    ([x,y,z],a)=>[x,y-.009*max(0,cos(a)),z])
  // Draw the visor out to a low beak. Keep the opening above the cheek plate.
  const visor=([x,y,z]:P,a:number):P=>[x,y+.012*abs(sin(a)),z+.021*pow(max(0,cos(a)),14)]
  m.loft([dark,iron,steel,steel,iron], [[-.137,.077,.107,.009],[-.131,.08,.111,.01],[-.106,.095,.132,.015],[-.05,.113,.155,.012],
    [-.012,.119,.156,.001],[-.005,.117,.147]],32,visor)
  m.wire(iron,[0,-.131,.143],[0,-.053,.189],.0032)
  m.wire(steel,[0,-.053,.189],[0,-.009,.179],.0032)
  // Recess the eye channel between a rolled brow and a narrow tilted lip.
  m.loft(voids,[[-.008,.115,.141,-.004],[.023,.115,.138,-.003]],32)
  // The eye cut ends at the temples. Wrap a continuous steel shell behind
  // the pivots, with a pair of flared plates protecting the back of the neck.
  const back=(y:number,w:number,d:number,z:number)=>Array.from({length:23},(_,i):P=>{
    const a=1.396+(TAU-2*1.396)*i/22
    return [w*sin(a),y,z+d*cos(a)]
  })
  m.sheet([dark,iron,steel,steel,steel,steel],[
    back(-.114,.123,.142,-.011),back(-.108,.126,.145,-.011),back(-.086,.123,.144,-.011),
    back(-.026,.121,.159,-.011),back(.022,.125,.149,-.009),back(.048,.118,.137,-.006),back(.074,.102,.118,-.004)
  ])
  m.sheet([dark,iron,iron],[back(-.149,.118,.142,-.017),back(-.144,.121,.146,-.014),
    back(-.134,.121,.145,-.014),back(-.101,.117,.135,-.009)])
  for(let i=0;i<9;i++){
    const a=1.28+i*.46
    m.spot(i===6?brass:iron,.121*sin(a),-.13,.144*cos(a)-.014,.0046,.0046,.0046,5)
  }
  for(const s of [-1,1]){
    const side=s*.116
    m.spot(iron,side,.003,.018,.014,.024,.034)
    m.spot(brass,s*.128,.008,.019,.005,.012,.012)
    m.spot(dark,s*.134,.008,.019,.002,.0065,.0065)
    m.wire(dark,[side,-.024,-.009],[side,-.116,-.054],.003)
    for(let i=0;i<4;i++){
      const a=.228+.153*i
      // Each opening follows the cheek curve down to the chin.
      const upper=visor([.117*sin(a),-.027,.161*cos(a)+.006],a)
      const middle=visor([.113*sin(a),-.05,.155*cos(a)+.012],a)
      const lower=visor([.104*sin(a),-.085+.004*i,.142*cos(a)+.014],a)
      upper[0]*=s; middle[0]*=s; lower[0]*=s
      m.wire(voids,upper,middle,.0042)
      m.wire(voids,middle,lower,.0042)
    }
  }
  return m
}

function buckle(m:Smith,x:number,y:number,z:number,w:number,h:number){
  const l:P=[x-w,y-h,z], r:P=[x+w,y-h,z], a:P=[x-w,y+h,z], b:P=[x+w,y+h,z]
  m.wire(brass,l,r,.004);m.wire(brass,a,b,.004)
  m.wire(brass,l,a,.004);m.wire(brass,r,b,.004)
  m.wire(worn,[x-w,y,z],[x+w+.006,y,z+.003],.0035)
}

export function torso() {
  const m=new Smith()
  m.loft(wool,[[-.015,.149,.119],[.286,.192,.124],[.484,.218,.113],[.532,.144,.101]])
  m.loft([dark,iron,iron],[[.017,.192,.143],[.032,.19,.146],[.065,.17,.124],[.136,.161,.117]],22)
  m.loft([dark,iron],[[.081,.173,.133],[.09,.173,.133],[.165,.161,.125]],20)
  m.loft([dark,bevel,steel,steel,steel,steel,iron], [[.124,.177,.135],[.131,.181,.143],[.135,.18,.145],
    [.191,.164,.132],[.28,.189,.158,.007],[.394,.225,.166,.014],[.486,.207,.133,.006],
    [.545,.145,.115]],32,([x,y,z],a,j)=>[x,y-(j<3?.026*pow(max(0,cos(a)),6):0),z+.024*pow(max(0,cos(a)),24)])
  m.loft(mail,[[.48,.139,.109],[.548,.133,.118],[.601,.101,.103],[.692,.094,.095]],26)
  m.loft([dark,iron,steel],[[.463,.179,.149],[.48,.181,.153],[.515,.155,.134],[.53,.145,.128]],28,
    ([x,y,z],a)=>[x,y-.032*pow(max(0,cos(a)),6),z+.018*pow(max(0,cos(a)),6)])
  m.wire(iron,[0,.126,.162],[0,.28,.19],.0035)
  m.wire(iron,[0,.28,.19],[0,.394,.204],.0037)
  for(const s of [-1,1]){
    m.wire(iron,[s*.097,.445,.152],[s*.024,.35,.194],.004)
    m.spot(brass,s*.149,.463,.113,.007,.007,.007)
    m.spot(brass,s*.123,.143,.104,.006,.006,.006)
    m.quad(leather,[s*.151,.51,.108],[s*.107,.49,.126],[s*.139,.381,.15],[s*.181,.409,.11])
    m.quad(hide,[s*.151,.51,.108],[s*.107,.49,.126],[s*.125,.55,-.056],[s*.18,.524,-.053])
    m.spot(brass,.161*s,.433,.135,.009,.008,.009)
    // Riveted cloak catches on the upper edge of the cuirass.
    m.spot(dark,.147*s,.503,.102,.031,.029,.021)
    m.spot(brass,.147*s,.503,.121,.024,.024,.01)
    m.spot(iron,.147*s,.503,.132,.016,.016,.009)
    m.spot(worn,.147*s,.503,.141,.006,.006,.004)
    m.quad(hide,[s*.186,.529,-.075],[s*.122,.531,-.092],[s*.13,.445,-.16],[s*.172,.445,-.158])
    m.spot(iron,s*.156,.49,-.13,.023,.023,.016)
    m.spot(brass,s*.155,.49,-.145,.012,.012,.008)
  }
  for(let i=0;i<13;i++){
    const u=(i-6)/6
    m.spot(i%2?brass:iron,.136*u,.399+.095*u*u,.211-.071*u*u,.009,.01,.005,5)
  }
  return m
}
export function pelvis() {
  const m=new Smith()
  m.loft(mail,[[-.158,.212,.153],[-.063,.207,.147],[.075,.158,.125]],22)
  m.loft([hide,leather,seam],[[.007,.196,.152],[.013,.202,.156],[.065,.182,.143],[.069,.178,.141]],22)
  buckle(m,-.021,.035,.156,.042,.026)
  m.quad(leather,[-.029,.012,.156],[-.07,.07,.145],[-.136,-.092,.183],[-.108,-.107,.186])
  for(let j=0;j<3;j++)m.spot(dark,.044+j*.023,.035,.152-j*.007,.004,.004,.005,5)
  for(const s of [-1,1]){
    m.loft([dark,iron,iron],[[-.139,.084,.146,0,.138*s],[-.13,.09,.151,0,.135*s],
      [-.068,.084,.148,0,.129*s],[.008,.072,.126,0,.126*s]],16)
    m.loft([dark,iron],[[-.072,.089,.151,0,.133*s],[-.065,.09,.153,0,.132*s],[.018,.072,.138,0,.127*s]],14)
    m.spot(brass,s*.139,-.045,.151,.006)
    m.spot(brass,s*.15,-.123,.149,.006)
    m.spot(leather,s*.199,.004,-.033,.044,.061,.062,8)
    m.spot(hide,s*.204,.021,-.03,.044,.028,.063,7)
    m.spot(brass,s*.234,.008,.021,.006)
  }
  return m
}

export function shoulder(s:number) {
  const m=new Smith(),x=.019*s
  const shirt=(p:P,a:number):P=>[p[0],p[1]-.014*s*sin(a),p[2]]
  m.loft([dark,iron],[[-.136,.091,.098,0,x],[-.13,.095,.102,0,x],[.017,.087,.114,0,x]],18,shirt)
  m.loft([dark,iron,iron],[[-.085,.097,.115,0,x],[-.079,.101,.117,0,x],
    [-.026,.102,.123,0,x],[.043,.079,.105,0,x]],20,shirt)
  m.loft(steel,[[-.036,.112,.137,0,x],[-.005,.113,.144,0,x],[.037,.106,.142,0,x],
    [.077,.091,.128],[.101,.06,.092,0,-x],[.109,.033,.052,0,-x]],24,
    ([x,y,z],a,j)=>[x,y-s*.024*sin(a)*(j<2?1:.6)+.008*cos(a),z])
  for(const dir of [-1,1]){
    m.spot(brass,x+.033*s,-.066,.112*dir,.006)
    m.spot(iron,x+.03*s,-.12,.096*dir,.005)
    m.spot(brass,x-.024*s,-.01,.139*dir,.005)
    m.spot(brass,x+.055*s,-.03,.12*dir,.005)
  }
  // Dented, asymmetrical crown pinned flush to the outside of the sword arm.
  if(s<0){
    const pin=(u:number,y:number):P=>[x-.03+u,y+.013,.152-6*(u-.03)**2-.089*y]
    m.quad(brass,pin(-.024,-.012),pin(.033,-.012),pin(.032,-.018),pin(-.024,-.018))
    m.tri(brass,pin(-.024,-.009),pin(-.037,.023),pin(0,-.009))
    m.tri(worn,pin(-.013,-.009),pin(.004,.035),pin(.011,-.009))
    m.quad(brass,pin(.009,-.01),pin(.026,.011),pin(.04,.018),pin(.034,-.01))
  }
  return m
}
export function limb(leg:boolean,lower:boolean) {
  const m=new Smith()
  if(leg&&lower) {
    m.loft(leather,[[0,.052,.055],[.127,.061,.075],[.267,.077,.088,-.012],[.412,.07,.066]],14)
    m.loft(iron,[[.05,.059,.071],[.114,.064,.079],[.25,.083,.094,-.007],[.332,.079,.085]],18)
    m.spot(wool,0,.412,0,.079,.087,.073)
    m.loft(steel,[[.324,.042,.026,.049],[.383,.081,.048,.054],[.426,.084,.052,.055],
      [.468,.071,.035,.055],[.488,.031,.016,.063]],18)
    m.wire(steel,[0,.093,.08],[0,.284,.09],.003)
    m.loft(hide,[[.268,.084,.097,-.007],[.292,.084,.094,-.005]],14)
    m.loft(leather,[[.06,.063,.076],[.08,.066,.08]],14)
    for(const s of [-1,1]) m.spot(brass,.079*s,.411,.045,.009,.009,.009,6)
  } else if(leg) {
    m.loft(wool,[[0,.064,.066],[.149,.083,.087],[.34,.107,.116],[.414,.091,.092]],14)
    m.loft(iron,[[.086,.071,.082,.006],[.18,.089,.096,.006],[.273,.106,.109,.003],[.33,.108,.108]],18)
    m.loft(leather,[[.119,.083,.093,.005],[.147,.09,.099,.005]],16)
  } else if(lower) {
    m.loft(iron,[[0,.043,.048],[.078,.048,.057],[.213,.062,.07],[.299,.065,.066],[.336,.059,.063]])
    m.loft(wool,[[.28,.052,.054],[.361,.066,.069],[.42,.063,.068],[.462,.047,.049]])
    m.spot(steel,0,.415,-.039,.069,.075,.046)
    m.loft([dark,steel],[[.018,.052,.057],[.031,.052,.057],[.064,.048,.054]],14)
    m.loft(hide,[[.102,.057,.066],[.139,.059,.068]],12)
    m.loft(leather,[[.252,.066,.072],[.279,.069,.072]],12)
    m.spot(brass,.039,.116,.052,.006)
  } else {
    m.loft(wool,[[0,.062,.064],[.219,.071,.079],[.353,.081,.09],[.415,.071,.082]])
    m.loft(iron,[[.102,.069,.073],[.215,.077,.084],[.331,.083,.091]])
    m.loft(leather,[[.117,.074,.081],[.149,.077,.079]],14)
  }
  return m
}
export function boot() {
  const m=new Smith()
  m.loft([hide,leather,leather,leather],[[-.083,.069,.151,.068],[-.06,.07,.152,.068],
    [-.023,.068,.148,.067],[.018,.06,.093,.024],[.099,.054,.059]],16)
  m.loft(iron,[[-.049,.071,.115,.106],[-.027,.07,.114,.106],[.003,.055,.087,.091],[.021,.048,.048,.066]],16)
  m.loft(hide,[[.022,.064,.073,.005],[.048,.062,.07,.003]],16)
  m.loft(dark,[[-.071,.073,.061,-.026],[-.018,.071,.063,-.024]],14)
  m.loft(hide,[[-.079,.069,.15,.068],[-.064,.072,.155,.068]],18)
  for(let i=0;i<3;i++)m.wire(steel,[-.05,-.015+i*.009,.15-i*.026],[.05,-.015+i*.009,.15-i*.026],.006)
  return m
}
export function fist() {
  const m=new Smith()
  m.spot(hide,0,0,0,.057,.069,.061)
  m.spot(iron,.021,.004,-.026,.048,.063,.046)
  for(let i=0;i<4;i++) {
    const y=-.038+i*.026
    m.spot(steel,.052,y,.014,.016,.013,.024,6)
    m.wire(iron,[.047,y,.024],[.006,y,.058],.013)
    m.wire(steel,[.006,y,.058],[-.029,y,.047],.012)
    m.wire(dark,[-.029,y,.047],[-.039,y,.017],.011)
  }
  m.wire(iron,[-.046,.044,-.033],[-.055,.031,.028],.019)
  m.spot(steel,-.052,.018,.031,.017,.023,.012,6)
  return m
}

export const bladeLength=1.536
export function sword(){
  const m=new Smith()
  // Blade sections run from edge through spine to edge on each face. Recess
  // the fuller between the shoulders and let it fade before the distal taper.
  for(const s of [-1,1]){
    const stations=[
      [.102,.046,.0088], [.258,.044,.0083], [1.03,.034,.0064],
      [1.221,.031,.006], [1.428,.024,.0055],[bladeLength,.0004,.0003]
    ]
    const section=(i:number,j:number):P=>{
      const [h,w,d]=stations[i]
      const points=[[-1,.02],[-.86,.53],[-.38,1],[-.24,i<3?.71:.931],[0,i<3?.663:1],
        [.24,i<3?.71:.931],[.38,1],[.86,.53],[1,.02]]
      const [a,b]=points[j]
      return [d*b*s,h,a*w]
    }
    const field=[bevel,iron,steel,dark,dark,steel,iron,bevel]
    for(let j=0;j<8;j++)for(let i=0;i<stations.length-1;i++){
      m.quad((i>2&&(j===3||j===4))?iron:field[j],section(i,j),section(i,j+1),section(i+1,j+1),section(i+1,j))
    }
    m.wire(iron,[0,.105,0],[0,.096,s*.106],.015)
    m.wire(steel,[0,.096,s*.106],[0,.107,s*.171],.011)
    m.spot(iron,0,.107,s*.17,.016,.019,.012)
    m.spot(steel,.009*s,.108,0,.017,.036,.042)
    m.spot(brass,.026*s,.109,0,.004,.014,.014)
    m.spot(brass,s*.033,-.185,0,.006,.013,.013)
  }
  m.loft([brass,hide,leather,brass], [[-.155,.026,.029],[-.138,.019,.022],[-.087,.017,.021],[.082,.021,.026],[.092,.024,.027]],12)
  for(let j=0;j<15;j++){
    const y=-.134+j*.014
    m.loft(hide,[[y,.02,.024],[y+.003,.02,.024]],10)
  }
  m.spot(iron,0,-.186,0,.035,.047,.042,12)
  return m
}
export function gilt() {
  const m=new Smith()
  for(const s of [-1,1]){
    m.wire(worn,[0,.13,s*.046],[0,1.03,s*.034],.0078)
    m.wire(worn,[0,1.03,s*.034],[0,1.43,s*.024],.0074)
    m.wire(worn,[0,1.43,s*.024],[0,bladeLength,0],.0056)
  }
  return m
}
export function shield(){
  const m=new Smith()
  // A shallow cylindrical bend, with slightly irregular timber staves under
  // the paint. Carry the forearm between two leather enarmes on the inner face.
  const side:[number,number][]=[[0,.389],[.114,.375],[.218,.349],[.255,.329],
    [.263,.218],[.261,.106],[.247,-.021],[.223,-.116],[.179,-.204],[.129,-.284],
    [.067,-.358],[0,-.428]]
  const rim=side.concat(side.slice(1,-1).reverse().map(([x,y]):[number,number]=>[-x,y]))
  const at=(i:number,d:number,k=1):P=>{
    const [u,v]=rim[i%rim.length],x=k*u
    return [x,k*v,d-.778*x*x]
  }
  for(let i=0;i<rim.length;i++){
    const a=at(i,.157),b=at(i+1,.157)
    m.quad(iron,a,b,at(i+1,.113),at(i,.113))
    m.quad(steel,a,b,at(i+1,.162,.977),at(i,.162,.977))
    m.quad(dark,at(i,.162,.977),at(i+1,.162,.977),at(i+1,.162,.928),at(i,.162,.928))
    m.quad(iron,at(i,.162,.928),at(i+1,.162,.928),at(i+1,.152,.916),at(i,.152,.916))
    m.quad(iron,at(i,.113),at(i+1,.113),at(i+1,.114,.927),at(i,.114,.927))
    m.spot(i%4===0?brass:steel,...at(i,.163,.956),.0065,.0065,.005,6)
    m.spot(dark,...at(i,.111,.956),.005,.005,.004,6)
  }
  // Clip every stave to the rim and curve the painted face to the same radius.
  const half=(x:number)=>{
    const ys:number[]=[]
    for(let i=1;i<side.length;i++){
      const [a,h]=side[i-1], [b,k]=side[i]
      if(x>=Math.min(a,b)&&x<=Math.max(a,b))ys.push(h+(k-h)*(x-a)/(b-a))
    }
    return [Math.min(...ys),Math.max(...ys)]
  }
  for(let j=0;j<16;j++){
    const a=(j-8)*.03098,b=a+.03086
    const pt=(x:number,n:number,z:number):P=>[x,.943*half(abs(x)/.947)[n],z-.778*x*x]
    const plank=[0x66452d,0x583927,0x724e34,0x69442d,0x543b2a]
    m.quad([plank[j%5],6],pt(a,0,.117),pt(b,0,.117),pt(b,1,.117),pt(a,1,.117))
    m.quad(hide,pt(a,0,.117),pt(a,0,.152),pt(a,1,.152),pt(a,1,.117))
    m.quad(hide,pt(b,0,.117),pt(b,0,.152),pt(b,1,.152),pt(b,1,.117))
    m.quad(j%5===1?[0x384741,6]:paint,pt(a,0,.153),pt(b,0,.153),pt(b,1,.153),pt(a,1,.153))
    if(j%2===0){
      const y=.943*half(abs(a)/.947)[0]+.031
      m.tri(elm,[a,y,.154-.778*a*a],[a,y+.104,.154-.778*a*a],[a+.006,y+.076,.155-.778*(a+.006)**2])
    }
  }
  const painted=(x:number,y:number):P=>[x,y,.1565-.778*x*x]
  const pigment:Alloy=[0x928064,6]
  for(const s of [-1,1]){
    m.quad(pigment,painted(s*.01,.078),painted(s*.083,.088),painted(s*.083,.074),painted(s*.014,.063))
    m.tri(pigment,painted(s*.01,.097),painted(s*.01,.227),painted(s*.043,.114))
    m.tri(pigment,painted(s*.023,.097),painted(s*.098,.182),painted(s*.082,.101))
    m.tri(pigment,painted(s*.029,-.107),painted(s*.004,-.253),painted(s*.012,-.116))
    m.wire(leather,[s*.12,-.105,.101],[s*.127,.17,.101],.016,8)
    m.spot(brass,s*.12,-.108,.095,.009)
    m.spot(iron,s*.116,.168,.098,.009)
  }
  m.spot(dark,0,-.014,.156,.084,.084,.029,16)
  m.spot(iron,0,-.014,.16,.067,.067,.057,16)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    m.spot(brass,.072*sin(a),-.014+.072*cos(a),.171,.005,.005,.005,5)
  }
  for(const y of [-.213,.118]){
    const arch=(i:number,v:number):P=>[.094*cos(i*Math.PI/12),y+v,.107-.14*sin(i*Math.PI/12)]
    for(let j=0;j<12;j++)m.quad(leather,arch(j,-.021),arch(j,.021),arch(j+1,.021),arch(j+1,-.021))
    for(const j of [0,12])m.spot(iron,...arch(j,0),.009)
  }
  m.wire(hide,[0,-.099,.109],[0,-.078,0],.018)
  m.wire(hide,[0,.099,.109],[0,.078,0],.018)
  m.wire(leather,[0,-.079,0],[0,.079,0],.019)
  return m
}
