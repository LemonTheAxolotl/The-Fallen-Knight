import * as THREE from 'three'
import { Smith } from './guard.ts'

// The same rest-space grain used on the knight, with deeper scoring,
// patchy black oxide and an uneven hammered reflection on the warden.
export function weather(material:THREE.MeshStandardMaterial){
  const base=material.onBeforeCompile
  material.customProgramCacheKey=()=>'gatekeeper-forged'
  material.onBeforeCompile=(shader,renderer)=>{
    base.call(material,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb*=value;',`
      vec4 hammer=texture2D(patina,treatment.xy*.37+vec2(.18,.42));
      float forged=1.-step(1.5,substrate);
      float oxide=smoothstep(.51,.72,hammer.r)*forged;
      float scrape=wear.g+hammer.g*.7;
      polish+=oxide*.17-forged*scrape*.17;
      diffuseColor.rgb*=value*(1.+forged*((hammer.r-.5)*.95+scrape*.41));
      diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.133,.067,.039),oxide*.43);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 toolMarks=vec3(wear.r-.5,hammer.r-.5,wear.g-.08);
      normal=normalize(normal+forged*toolMarks*vec3(.21,.19,.12));
    `)
  }
}

type Point=[number,number,number]
type Finish=[number,number]
const {sin,cos,abs,max,exp,PI}=Math
const plate:Finish=[0x626669,0], obsidian:Finish=[0x393d41,0], steel:Finish=[0x858884,0],
 edge:Finish=[0xa4a5a0,1], cut:Finish=[0xcdcdbe,1], brass:Finish=[0xa47a41,2],
 leather:Finish=[0x5b3726,3], strap:Finish=[0x352320,3], rubbed:Finish=[0x845739,3],
 black:Finish=[0x100e10,4], padding:Finish=[0x262326,4], wine:Finish=[0x762326,4],
 red:Finish=[0x932b28,4], mail:Finish=[0x737473,5], oak:Finish=[0x503221,6]
function line(m:Smith,h:Finish,r:number,...p:Point[]){
  for(let i=1;i<p.length;i++)m.wire(h,p[i-1],p[i],r)
}
function loop(m:Smith,h:Finish,x:number,y:number,z:number,w:number,d:number,r:number,n=12) {
  line(m,h,r,...Array.from({length:n+1},(_,i):Point=>[x+w*sin(2*PI*i/n),y+d*cos(2*PI*i/n),z]))
}
function rivet(m:Smith,x:number,y:number,z:number,r=.009,h=brass){
  m.spot(h,x,y,z,r,r,r*.65,6)
}
function bruise(x:number,y:number,r:number){
  return exp(-(x*x+y*y)/(r*r))
}

// A fluted sallet with a hinged face guard and a steel spine over the nose.
// The eye cavity and the raised edges of the visor follow the same V.
const brow=(x:number)=>.022+.032*abs(x)/.14
export function helmet(){
  const m=new Smith()
  m.loft(black,[[-.134,.115,.13],[.062,.125,.144]],28)
  m.loft([obsidian,steel,plate,plate,plate,plate,plate,steel],
    [[.036,.147,.176],[.04,.152,.182],[.05,.15,.177],[.085,.14,.151,-.009],
    [.123,.119,.127,-.017],[.157,.081,.09,-.022],[.174,.042,.056,-.016],
    [.177,.02,.032,-.01],[.178,.004,.008]],40,([x,y,z],a,i)=>{
      const front=max(0,cos(a))
      const dent=.014*bruise(x+.071,y-.096,.026)*front
      return [x,y+(brow(x)-.022)*front*max(0,1-i*.22),z+.012*front**18-dent]
    })
  const back=(y:number,w:number,d:number)=>Array.from({length:25},(_,i):Point=>{
    const a=1.1+i*(2*PI-2.2)/24
    return [w*sin(a),y+.027*cos(a),d*cos(a)-.023]
  })
  for(let i=0;i<3;i++){
    const y=-.149+i*.069, w=.152-.005*i
    m.sheet([steel,plate,obsidian],[back(y,w,.18-i*.011),back(y+.006,w+.002,.183-i*.011),
      back(y+.027,w-.004,.169-i*.01),back(y+.101,w-.015,.142-i*.01)])
  }
  // Cheek plates meet at an angular ridge beneath the black eye slot.
  const mask=(a:number,y:number,w:number,d:number):Point=>{
    const x=w*sin(a)
    return [x,y+.034*abs(sin(a)),d*cos(a)+.033*max(0,cos(a))**12]
  }
  const profile=[[ -.16,.083,.135],[-.154,.094,.142],[-.122,.112,.153],
    [-.067,.134,.165],[.001,.141,.172],[.008,.143,.174],[.012,.139,.165]]
  m.sheet([steel,plate,plate,plate,steel,obsidian],profile.map(([y,w,d])=>
    Array.from({length:33},(_,i)=>mask((i-16)*.097,y,w,d))))
  m.loft(black,[[.004,.137,.162],[.042,.134,.157]],32,([x,y,z])=>[x,y+brow(x)-.022,z])
  for(const s of [-1,1]){
    m.sheet([steel,plate,steel],[[.008,.201,.018],[.048,.197,.017],[.139,.113,.012],[.184,.004,.004]]
      .map(([y,z,w]):Point[]=>[[0,y,z+.012],[s*w,y,z],[s*w,y,z-.029]]))
    m.spot(obsidian,s*.14,.029,.018,.015,.036,.038)
    m.spot(steel,s*.153,.029,.018,.008,.025,.026)
    m.spot(brass,s*.161,.029,.018,.006,.012,.013,6)
    for(let j=0;j<5;j++){
      const a=(.24+j*.166)*s
      const slot=(h:number,k:number)=>mask(a+k,h,h<-.07?.12:.137,h<-.07?.164:.174)
      const y=-.109+.005*j
      m.quad(black,slot(y,-.036),slot(y,.036),slot(-.025,.036),slot(-.025,-.036))
      m.wire(steel,slot(y,.04),slot(-.025,.04),.0016)
    }
    for(let i=0;i<3;i++)rivet(m,...mask(s*(.33+i*.23),-.132,.107,.154),.005)
  }
  return m
}
export function embers(head:THREE.Group){
  const m=new Smith()
  for(const s of [-1,1]){
    const lid=(t:number,h:number):Point=>{
      const x=.024+.083*t
      return [s*x,brow(x)+.001+h*(.002+.0044*sin(PI*t)),.173*Math.sqrt(1-(x/.145)**2)]
    }
    for(let j=0;j<10;j++){
      const a=j/10,b=(j+1)/10
      for(const k of [-1,1]){
        const c:Finish=[k>0?0xffad3b:0xff6507,0]
        m.quad(c,lid(a,0),lid(b,0),lid(b,k),lid(a,k))
      }
    }
  }
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false})
  const mesh=m.mesh(mat,head)
  mesh.castShadow=mesh.receiveShadow=false
  // A soft amber penumbra inside the slit, occluded by the actual helmet.
  const pixels=new Uint8Array(64*16*4)
  for(let j=0;j<16;j++)for(let i=0;i<64;i++){
    const f=Math.exp(-((i-31.5)**2/260+(j-7.5)**2/14))
    pixels.set([255,100,10,Math.round(206*f)],(j*64+i)*4)
  }
  const map=new THREE.DataTexture(pixels,64,16)
  map.magFilter=THREE.LinearFilter;map.needsUpdate=true
  const glow=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})
  const plane=new THREE.PlaneGeometry(.154,.059)
  for(const s of [-1,1]){
    const glint=new THREE.Mesh(plane,glow)
    glint.rotation.set(0,s*.56,s*.205,'YXZ');glint.position.set(s*.065,.039,.171)
    head.add(glint)
  }
  return {mesh,mat,glow}
}

export function cuirass(){
  const m=new Smith()
  m.loft(mail,[[.005,.222,.158],[.16,.211,.155],[.38,.284,.19],[.496,.292,.174],[.572,.193,.148],[.69,.129,.118]],28)
  // Curved plackart, overlapping hoops and a breastplate dished by old blows.
  for(let i=0;i<3;i++){
    const y=.058+.055*i,w=.224+i*.009,d=.161+i*.011
    m.loft([obsidian,steel,plate],[[y,w,d],[y+.005,w+.004,d+.005],[y+.011,w+.003,d+.004],[y+.078,w+.005,d+.007]],24,
      ([x,y,z],a)=>[x,y-.023*max(0,cos(a))**6,z])
  }
  m.loft([obsidian,steel,plate,plate,plate,plate,plate,plate,plate,obsidian],
    [[.19,.247,.183],[.193,.251,.187],[.203,.252,.19],[.255,.266,.203],[.325,.293,.221],
     [.373,.31,.228],[.409,.323,.223],[.458,.322,.207],[.503,.297,.178],[.551,.217,.135],[.566,.165,.128]],48,
    ([x,y,z],a)=>{
      const f=max(0,cos(a))
      const dent=.03*bruise(x-.153,y-.376,.042)+.019*bruise(x+.084,y-.293,.03)
      return [x,y-.043*f**12*max(0,1-(y-.19)*7),z+f*(.026*f**27+.015*bruise(abs(x)-.137,y-.4,.083)-dent)]
    })
  for(const s of [-1,1]){
    line(m,steel,.004,[s*.026,.198,.211],[s*.126,.25,.184],[s*.231,.29,.116])
    for(let i=0;i<3;i++)rivet(m,s*(.137+i*.035),.226+.016*i,.164-.017*i,.007,steel)
    // Collar clasps and two leather suspenders that curve over the trapezius.
    m.sheet([strap,leather,leather,strap],[[.373,.182,.213],[.461,.207,.174],[.526,.225,.131],[.556,.245,.014],[.459,.216,-.173]]
      .map(([y,x,z]):Point[]=>[[s*(x-.033),y,z+.021],[s*x,y,z],[s*(x+.033),y,z-.027]]))
    m.spot(obsidian,s*.209,.467,.173,.049,.048,.019,14)
    loop(m,brass,s*.209,.467,.191,.037,.037,.006)
    rivet(m,s*.209,.467,.194,.017,steel)
  }
  // A broad baldric wraps from the left shoulder down to the belt.
  const strapRows:Point[]=[
    [-.232,.519,.122],[-.206,.464,.18],[-.163,.406,.214],[-.11,.344,.235],
    [-.052,.291,.232],[0,.249,.243],[.066,.205,.212],[.124,.164,.179],[.189,.117,.121],[.223,.072,.068]]
  const rim=(i:number,s:number):Point=>{
    const [x,y,z]=strapRows[i]
    return [x+.022*s,y+.028*s,z-.017*s*Math.sign(x)]
  }
  m.sheet(leather,strapRows.map((_,i)=>[rim(i,-1),rim(i,1)]))
  for(const s of [-1,1])line(m,strap,.004,...strapRows.map((_,i)=>rim(i,s)))
  for(let i=2;i<9;i++)rivet(m,...strapRows[i],.006,brass)
  line(m,brass,.006,rim(3,-1),rim(3,1),rim(4,1),rim(4,-1),rim(3,-1))
  // Slung chain hanging between the two mantle pins.
  for(let i=-8;i<=8;i++){
    const u=i/8
    loop(m,i%2?plate:steel,i*.024,.35+.115*u*u,.267-.072*u*u,.018,i%2?.007:.015,.0045,10)
  }
  m.loft([wine,red,wine,wine],[[.481,.235,.174],[.509,.265,.191],[.549,.255,.197],[.568,.228,.177],[.59,.164,.148]],32,
    ([x,y,z],a,i)=>[x,y+.016*sin(3*a+i*.6)+.027*sin(a),z+.01*cos(a*6+i)])
  m.loft([obsidian,plate,steel],[[.55,.194,.164],[.574,.191,.171],[.595,.18,.16],[.602,.181,.164]],28)
  // Scored channels crossing the leading flank, with one freshly exposed lip.
  for(let i=0;i<3;i++){
    const x=.056+.018*i
    line(m,obsidian,.005,[x,.305,.219-i*.006],[x+.069,.365,.208-i*.011],[x+.122,.421,.191-i*.012])
    line(m,edge,.0018,[x+.004,.305,.22-i*.006],[x+.072,.365,.209-i*.011])
  }
  return m
}

export function belt(){
  const m=new Smith()
  m.loft([mail,mail,padding],[[-.229,.265,.196],[-.188,.265,.2],[-.11,.245,.177],[.069,.216,.157]],28,
    ([x,y,z],a,j)=>[x,y+(j<2?.021*sin(5*a)+.04*abs(sin(a)):0),z])
  m.loft([strap,leather,strap],[[0,.24,.184],[.008,.243,.185],[.079,.235,.179],[.085,.232,.18]],28)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=-.187+.061*i,x=s*(.225-i*.014)
      m.loft([steel,plate,obsidian],[[y,.088,.181,0,x],[y+.009,.09,.182,0,x],[y+.074,.079,.169,0,x],[y+.086,.071,.158,0,x]],18,
       ([x,y,z],a)=>[x,y+.022*cos(a),z])
      rivet(m,x,y+.058,.179,.008,steel)
    }
    for(let j=1;j<=3;j++)rivet(m,s*(.066+j*.034),.044,.189-.006*j*j,.007)
    line(m,brass,.009,[s*.068,.012,.193],[s*.068,.074,.193],[-s*.068,.074,.193],[-s*.068,.012,.193])
  }
  m.wire(brass,[-.066,.043,.192],[.024,.043,.204],.006)
  // A narrow split skirt leaves the key visible even in a low stance.
  for(const s of [-1,1])m.sheet([wine,wine,wine],Array.from({length:4},(_,i)=>
    Array.from({length:9},(_,j):Point=>[s*(.004+.014*i+j*.017),-.116*i-(i===3?.046*cos(j*1.53+s):0),
      .195+.031*i+.016*sin(j*1.5+i*.38)])))
  line(m,strap,.015,[.118,.048,.144],[.105,.014,.216],[.103,-.034,.252])
  loop(m,brass,.102,-.062,.263,.042,.046,.009)
  loop(m,edge,.085,-.122,.298,.024,.027,.007)
  m.wire(brass,[.085,-.139,.304],[.03,-.367,.378],.013)
  for(let i=0;i<3;i++)m.wire(brass,[.034+.005*i,-.355+i*.022,.374-i*.008],[.084+.004*i,-.344+i*.022,.374-i*.008],.008)
  return m
}

export function shoulder(side:number,heavy=side>0){
  const m=new Smith()
  m.loft(mail,[[-.153,.117,.131],[-.037,.148,.144],[.048,.139,.139],[.098,.088,.095],[.111,.03,.042]],20)
  const scale=heavy?1:.88
  for(let i=0;i<(heavy?3:2);i++){
    const y=-.165+i*.048,r=(.147+i*.01)*scale
    m.loft([obsidian,steel,plate],[[y,r,.156],[y+.005,r+.004,.161],[y+.011,r+.004,.162],[y+.088,r-.002,.15]],20,
      ([x,y,z],a)=>[x+.015*side,y-.033*side*sin(a),z])
  }
  m.loft([obsidian,steel,heavy?plate:obsidian,plate,plate,plate,steel],
    [[-.044,.185,.207],[-.038,.191,.211],[-.026,.191,.21],[.044,.178,.194],[.092,.155,.163],
     [.134,.112,.121],[.152,.068,.071],[.158,.02,.026]],32,
    ([x,y,z],a,i)=>{
      const slot=heavy?.026*bruise(x-.067,z-.182,.038):0
      return [side*.009+x*scale,y*scale-.04*side*sin(a)-slot-(heavy&&i<3?.034*bruise(a-1.15,0,.13):0),z*scale-slot]
    })
  for(let i=-3;i<=3;i++){
    const a=i*.41
    rivet(m,side*(.01+scale*.182*sin(a)),.006-.04*sin(a),scale*.204*cos(a),.009,i===0?brass:steel)
  }
  if(heavy){
    // Raised, battered sword breaker, broken short towards the neck.
    m.sheet([plate,steel,edge],Array.from({length:4},(_,j)=>Array.from({length:19},(_,i):Point=>{
      const a=(i-9)*.149
      const damage=i===7?.049:i===8?.028:i===13?.034:0
      return [.13*cos(a)+j*.009,.013+j*(.052-damage*.31)*cos(a),.186*sin(a)]
    })))
  }
  return m
}
export function limb(leg:boolean,lower:boolean){
  const m=new Smith()
  const k=leg?1.12:1
  if(!lower){
    // Muscle groups taper down into the padded elbow or knee.
    m.loft(leg?padding:mail,[[-.029,.082,.079],[.055,.094,.091],[.149,.105,.11,.014],
      [.246,.118,.126,.011],[.346,.13,.124],[.396,.124,.121],[.45,.082,.077]],20,
      ([x,y,z])=>[x*k,y,z*k])
    m.loft([steel,plate,plate,obsidian],[[.088,.109,.108],[.096,.114,.111],[.192,.122,.127,.011],
      [.271,.131,.132,.006],[.304,.13,.131]],20,([x,y,z],a)=>[x*k,y-.022*cos(a),z*k])
    m.loft([strap,leather,rubbed],[[.125,.119*k,.128*k,.009],[.13,.121*k,.13*k,.009],
      [.161,.124*k,.136*k,.01],[.165,.121*k,.132*k,.01]],20)
    rivet(m,0,.143,.143*k,.009)
  }else{
    m.loft(mail,[[0,.066*k,.067*k],[.162,.082*k,.081*k],[.339,.104*k,.095*k],[.443,.081*k,.09*k]],18)
    m.loft([steel,plate,plate,plate,obsidian,steel],[[.02,.073,.078],[.03,.078,.08],[.098,.076,.084],
      [.223,.103,.105,-.006],[.286,.109,.104],[.329,.098,.093],[.336,.103,.098]],20,
      ([x,y,z],a)=>[x*k,y,z*k+.012*max(0,cos(a))**14])
    for(const [y,w] of [[.065,.081],[.259,.112]]){
      m.loft([strap,leather,strap],[[y,w*k,w*k],[y+.004,w*k+.003,w*k+.003],[y+.028,w*k+.003,w*k+.003],[y+.032,w*k,w*k]],18)
      rivet(m,.046,y+.015,w*k-.006,.007)
    }
    m.spot(padding,0,.415,0,.099*k,.094,.096*k,14)
    const sign=leg?1:-1
    m.loft([steel,plate,plate,plate,steel],[[.31,.057,.018,sign*.094],[.328,.083,.041,sign*.09],
      [.398,.108,.067,sign*.072],[.445,.102,.062,sign*.079],[.484,.069,.041,sign*.073],[.494,.039,.026,sign*.068]],18,
      ([x,y,z],a)=>[x*k,y+.026*sign*cos(a),z+sign*.024*max(0,sign*cos(a))**10])
    if(leg){
      line(m,steel,.003,[0,.343,.114],[0,.425,.163],[0,.47,.165],[0,.505,.136])
      for(const s of [-1,1])m.spot(obsidian,s*.109,.401,.046,.018,.084,.058,10)
    }
    for(const s of [-1,1])m.spot(brass,s*.102*k,.413,sign*.075,.011,.014,.014,6)
  }
  return m
}
export function boot(){
  const m=new Smith()
  m.loft([black,strap,leather,strap,leather],[[-.114,.091,.175,.068],[-.089,.095,.178,.068],
    [-.082,.094,.178,.068],[-.045,.09,.17,.066],[.015,.075,.122,.025],[.116,.068,.071]],20)
  m.loft([obsidian,steel,plate,plate],[[-.086,.09,.116,.139],[-.077,.095,.118,.138],
    [-.068,.095,.119,.137],[-.025,.087,.105,.122],[.013,.057,.059,.088]],20)
  for(let i=0;i<3;i++){
    const z=.154-i*.034,y=-.012+i*.015
    const arc=(dy:number,dz:number)=>Array.from({length:13},(_,j):Point=>{
      const a=PI*(j/12-.5)
      return [.093*sin(a),y+dy-.052*(1-cos(a)),z+dz+.021*cos(a)]
    })
    m.sheet([steel,plate],[arc(0,.006),arc(.006,.004),arc(.02,-.034)])
  }
  m.loft([obsidian,steel,plate],[[.016,.091,.102,.013],[.029,.092,.103,.013],
    [.036,.09,.1,.013],[.095,.081,.086]],18)
  return m
}
export function fist(side:number){
  const m=new Smith()
  m.spot(strap,side*.035,0,-.015,.061,.097,.077,12)
  m.spot(plate,side*.076,.002,-.025,.031,.09,.065,12)
  for(let i=0;i<4;i++){
    const y=-.068+i*.044
    m.spot(steel,side*.063,y,.037,.027,.021,.029)
    m.wire(plate,[side*.065,y,.035],[side*.012,y,.068],.021,8)
    m.wire(obsidian,[side*.015,y,.067],[-side*.04,y,.05],.02,8)
    m.spot(leather,-side*.041,y,.038,.019,.02,.029)
  }
  m.wire(leather,[-side*.012,.076,-.058],[-side*.062,.047,.014],.032)
  m.spot(plate,-side*.064,.042,.009,.025,.037,.026)
  return m
}

// The hooked cutting edge passes through the original weapon-tip socket.
// A series of cross sections blends from the forged eye to the honed blade.
export function axe(){
  const m=new Smith()
  m.loft([steel,plate,brass,strap,oak,oak,plate,steel],[[-.76,.038,.038],[-.72,.062,.062],
    [-.651,.059,.059],[-.633,.045,.045],[-.33,.039,.039],[.58,.042,.042],[1.16,.056,.056],[1.58,.069,.069],[1.664,.061,.061]],16)
  const wrap=(a:number,dy:number,r:number):Point=>[r*cos(a),-.34+a*.056/(2*PI)+dy,r*sin(a)]
  for(let i=0;i<18;i++){
    const band=(dy:number,r:number)=>Array.from({length:17},(_,j)=>wrap(2*PI*(i+j/16),dy,r))
    m.sheet([strap,leather,leather,strap],[band(0,.043),band(.004,.045),band(.039,.046),band(.051,.046),band(.056,.043)])
  }
  for(const y of [-.36,.673,.728,1.047]){
    const r=y>1?.071:.055
    m.loft([steel,obsidian,steel],[[y,r-.006,r-.006],[y+.007,r,r],[y+.036,r,r],[y+.042,r-.004,r-.004]],12)
  }
  m.loft([steel,plate,obsidian,plate,steel,plate],[[1.081,.074,.084],[1.12,.089,.091],
    [1.179,.103,.109],[1.511,.103,.104],[1.571,.111,.11],[1.597,.099,.099],[1.66,.074,.071]],16)
  const n=64
  const row=(s:number,v:number,width:number)=>Array.from({length:n+1},(_,i):Point=>{
    const u=i/n, y=.646+1.325*u
    const nick=i===11?.031:i===32?.017:i===33?.039:i===49?.025:i===57?.011:0
    const z=.323+.084*u+.21*4*u*(1-u)-nick
    const lower=.646+.54*(1-v)**1.65,upper=1.971-.42*(1-v)**1.7
    const dent=.012*bruise(u-.64,v-.64,.06)+.014*bruise(u-.38,v-.55,.054)
    return [s*(width-dent*4*v*(1-v)),v===1?y:lower+(upper-lower)*u,
      .034+(z-.034)*v+.077*(1-u)**6*sin(v*PI)]
  })
  for(const s of [-1,1]){
    m.sheet([obsidian,plate,plate,plate,plate,steel,plate,obsidian,steel,edge,cut],
      [[0,.084],[.14,.098],[.28,.093],[.43,.079],[.59,.063],[.7,.05],
        [.715,.05],[.74,.046],[.775,.044],[.811,.042],[.966,.009],[1,.001]].map(([v,w])=>row(s,v,w)))
    const poll=(z:number,w:number,h:number):Point[]=>[
      [s*.83*w,1.363-h,z],[s*w,1.39-h,z],[s*w,1.336+h,z],[s*.83*w,1.363+h,z]]
    m.sheet([plate,obsidian,steel,plate,edge],[poll(0,.079,.179),poll(-.142,.072,.107),
      poll(-.251,.061,.094),poll(-.278,.08,.118),poll(-.327,.081,.121),poll(-.345,.074,.111)])
    for(const y of [1.22,1.51]){
      m.spot(obsidian,s*.103,y,.015,.014,.035,.035,10)
      m.spot(brass,s*.117,y,.015,.009,.019,.019,8)
    }
    for(const i of [17,29,41,53]){
      const [x,y,z]=row(s,.34,.088)[i]
      m.spot(steel,x,y,z,.012,.016,.016,8)
    }
    m.quad(plate,[s*.054,.79,0],[s*.073,1.15,-.056],[s*.09,1.16,.047],[s*.055,.858,.028])
    for(const y of [.881,1.012])m.spot(steel,s*(.062+.05*(y-.88)),y,0,.009,.014,.014)
    // Narrow, uneven grind marks left by repeated sharpening.
    const bevel=row(s,.823,.041),lip=row(s,.932,.018)
    for(let i=0;i<22;i++){
      const k=5+(i*13)%54
      const a=bevel[k],b=bevel[k+1]
      m.tri(i%3?steel:cut,a,[a[0],a[1]+(b[1]-a[1])*.16,a[2]+(b[2]-a[2])*.16],lip[k])
    }
  }
  for(const k of [0,n]){
    const samples=[[0,.084],[.14,.098],[.28,.093],[.43,.079],[.59,.063],[.7,.05],[.715,.05],[.74,.046],[.775,.044],[.811,.042],[.966,.009],[1,.001]]
    m.sheet(steel,samples.map(([v,w])=>[row(-1,v,w)[k],row(1,v,w)[k]]))
  }
  for(const s of [-1,1]){
    const top=(z:number,w:number,h:number):Point[]=>[[-w*.83,1.363+h*s,z],[w*.83,1.363+h*s,z]]
    m.sheet(plate,[top(0,.079,.179),top(-.142,.072,.107),top(-.251,.061,.094),top(-.278,.08,.118),top(-.327,.081,.121),top(-.345,.074,.111)])
  }
  m.quad(steel,[-.072,1.252,-.345],[.072,1.252,-.345],[.072,1.474,-.345],[-.072,1.474,-.345])
  return m
}
