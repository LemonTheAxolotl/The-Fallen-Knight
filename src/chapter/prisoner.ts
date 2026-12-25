import { Smith } from '../guard.ts'
import { ease, grip, mix, windowed, type Pose, type Stance } from '../poses.ts'
import type { Sequence } from './cinematics.ts'

type Colour=[number,number]
const flax:Colour=[0x958162,4],fold:Colour=[0x695843,4],rope:Colour=[0x524032,6],patch:Colour=[0x76644e,4],
  thread:Colour=[0xb9a47c,4],hide:Colour=[0x483229,3],sole:Colour=[0x2a211f,3],pants:Colour=[0x514943,4],
  skin:Colour=[0xbf855e,4],shade:Colour=[0x91563f,4],hair:Colour=[0x32241e,4],strand:Colour=[0x49342a,4],
  dark:Colour=[0x1c1515,4],iron:Colour=[0x575451,0],edge:Colour=[0x9a8870,0]

export function face(){
  const m=new Smith()
  m.loft(skin,[[-.212,.066,.064,-.016],[-.105,.062,.06,-.018],[-.052,.076,.076,-.014]])
  m.loft(skin,[[-.117,.041,.045,.052],[-.092,.074,.078,.026],[-.028,.091,.101,.006],
    [.025,.091,.103,-.002],[.064,.096,.109,-.007],[.113,.089,.095,-.01],[.143,.04,.056,-.02]],24)
  m.loft(strand,[[-.143,.033,.042,.047],[-.12,.062,.073,.035],[-.092,.079,.084,.024],[-.062,.085,.093,.01],[-.046,.086,.086,.003]],20)
  m.spot(shade,0,-.071,.109,.028,.006,.005)
  m.wire(dark,[-.026,-.067,.108],[.026,-.066,.108],.002)
  m.loft(skin,[[-.045,.016,.011,.109],[-.032,.016,.019,.111],[.025,.009,.009,.099]],10)
  for(const s of [-1,1]){
    m.spot(skin,s*.094,-.008,-.006,.016,.033,.02)
    m.spot(shade,s*.102,-.008,.001,.009,.02,.011)
    m.spot(shade,s*.039,.006,.089,.028,.014,.009)
    m.spot([0xd9c2a2,4],s*.039,.006,.094,.017,.005,.005)
    m.spot(dark,s*.037,.006,.098,.005,.006,.003)
    m.wire(hair,[s*.014,.018,.102],[s*.061,.029,.081],.007)
    m.wire(hair,[s*.061,.029,.081],[s*.072,.022,.065],.005)
    m.wire(hair,[s*.088,.06,.035],[s*.079,-.074,.046],.013)
    m.wire(hair,[s*.003,-.048,.111],[s*.045,-.067,.094],.01)
    for(let i=0;i<8;i++)m.wire(i%3?hair:strand,[s*(.009+i*.008),-.079,.105-i*.004],
      [s*(.011+i*.006),-.15+i*.005,.084-i*.002],.008)
  }
  m.loft(hair,[[.06,.104,.118,-.012],[.107,.109,.119,-.01],[.144,.084,.088,-.016],[.158,.023,.039,-.021]],24)
  for(let i=0;i<33;i++){
    const a=i*6.283/33,x=Math.sin(a),z=Math.cos(a),h=.054-.143*(1-z)/2+.023*Math.sin(a*7)
    m.loft(i%5?hair:strand,[[h,.003,.004,.117*z-.013,.098*x-.013],[h+.052,.023,.021,.109*z-.011,.096*x],
      [.114,.022,.026,.094*z-.012,.087*x+.008],[.156,.012,.016,.047*z-.02,.045*x+.021]],8)
  }
  m.wire([0x974430,4],[.059,.06,.083],[.033,.024,.098],.002)
  return m
}

const wrinkles=([x,y,z]:[number,number,number],a:number,i:number):[number,number,number]=>{
  const ripple=1+.036*Math.cos(a*11+i*.56)+.019*Math.sin(a*6-i*.8)
  return [x*ripple,y+.008*Math.sin(a*4+i*.8),z*ripple]
}
export function tunic(){
  const m=new Smith()
  m.loft([fold,patch,flax,flax,patch,flax,flax,flax],[[.002,.155,.123],[.106,.157,.11],[.13,.179,.115],
    [.158,.16,.11],[.205,.18,.116],[.29,.185,.123],[.391,.219,.144],[.477,.223,.109],[.532,.085,.092]],40,wrinkles)
  m.loft(fold,[[.513,.111,.1],[.545,.079,.078]],18)
  m.tri(shade,[-.065,.534,.078],[0,.393,.145],[.064,.534,.078])
  for(let i=0;i<4;i++)m.wire(rope,[-.021-i*.009,.41+i*.027,.146-i*.012],[.024+i*.008,.43+i*.027,.14-i*.012],.004)
  m.quad(patch,[-.119,.217,-.09],[-.141,.336,-.1],[.014,.373,-.137],[.027,.248,-.134])
  for(let i=0;i<7;i++)m.wire(thread,[-.117+i*.021,.337+i*.005,-.139],[-.115+i*.021,.353+i*.005,-.139],.002)
  for(let i=0;i<6;i++)m.wire(fold,[.056,.23+i*.009,-.12],[.133,.264+i*.011,-.095],.003)
  return m
}
export function rags(){
  const m=new Smith()
  m.loft([fold,patch,flax,fold],[[ -.17,.211,.149],[-.125,.209,.144],[-.011,.19,.128],[.072,.16,.119],[.107,.162,.119]],48,
    (p,a,i)=>{if(!i)p[1]+=.04*Math.sin(15*a)-.041*Math.cos(7*a);return wrinkles(p,a,i)})
  for(let i=0;i<3;i++)m.loft(i===1?fold:rope,[[.048+i*.017,.18,.131],[.067+i*.017,.179,.132]],24,wrinkles)
  m.spot(rope,.09,.06,.119,.031,.032,.023)
  m.wire(rope,[.09,.065,.12],[.122,-.159,.127],.009)
  m.wire(rope,[.09,.065,.12],[.062,-.083,.144],.009)
  return m
}
export function sleeve(leg:boolean,lower:boolean){
  const m=new Smith()
  if(leg&&lower){
    m.loft(pants,[[.2,.061,.057],[.26,.081,.079],[.29,.073,.065],[.31,.081,.077],[.396,.077,.076],[.444,.067,.062]],20,wrinkles)
    m.loft([hide,sole,hide,hide,sole,hide],[[0,.06,.066],[.054,.057,.063],[.074,.068,.073],[.095,.059,.067],
      [.19,.077,.082],[.21,.081,.084],[.24,.083,.091]],18,wrinkles)
  }else if(leg){
    m.loft([pants,pants,sole,pants,pants,pants,pants],[[ -.046,.059,.056],[.022,.077,.08],[.057,.082,.077],
      [.065,.081,.075],[.095,.08,.085],[.132,.091,.094],[.267,.101,.104],[.414,.089,.099]],22,wrinkles)
  }else if(lower){
    m.loft(skin,[[0,.038,.037],[.112,.043,.045],[.268,.062,.064],[.359,.056,.058],[.436,.052,.051]])
    m.spot(skin,0,.407,0,.056,.063,.056,12)
    m.loft([edge,iron,edge],[[.047,.056,.055],[.056,.058,.058],[.122,.058,.058],[.131,.055,.055]])
    for(let i=0;i<7;i++)m.spot(edge,Math.sin(i*.898)*.058,.087,.057*Math.cos(i*.898),.006)
    for(let i=0;i<3;i++){
      const a=.072+i*.029
      m.wire(iron,[a,.064,0],[a+.028,.077,.018],.006)
      m.wire(iron,[a,.098,0],[a+.028,.077,.018],.006)
    }
  }else m.loft([fold,flax,patch,flax,flax,patch,flax],[[.005,.056,.066],[.049,.082,.082],[.066,.071,.074],
      [.097,.079,.084],[.124,.066,.073],[.29,.087,.093],[.363,.088,.091],[.422,.083,.086],[.46,.056,.061],[.474,.021,.027]],24,wrinkles)
  return m
}
export function hand(s:number){
  const m=new Smith()
  m.spot(skin,0,0,0,.048,.059,.049)
  for(let j=0;j<4;j++)m.spot(skin,.025*s,.037-j*.024,.034,.026,.014,.025)
  m.wire(skin,[-s*.027,.037,.025],[.012*s,.018,.058],.018)
  return m
}
export function shoe(){
  const m=new Smith()
  m.loft([sole,hide,hide,hide,hide],[[-.083,.073,.147,.073],[-.055,.076,.15,.074],[-.015,.074,.141,.07],
    [.021,.068,.11,.042],[.057,.062,.068],[.084,.06,.068]],18)
  m.loft(sole,[[.023,.067,.093,.024],[.044,.067,.089,.024]],16)
  return m
}
export function cudgel(){
  const m=new Smith()
  m.loft([[0x573822,6],[0x875932,6],hide,[0x80552f,6],[0x744927,6],rope,[0x69442c,6]],
    [[-.142,.037,.032],[-.11,.032,.028],[.069,.027,.025],[.081,.03,.028],[.36,.052,.047],[.48,.065,.064],[.51,.065,.066],[.58,.049,.051]],10)
  return m
}
export type Costume={club:boolean;crouch:boolean;scene?:Sequence;time:number}
export function prisonerPose(s:Stance,p:Pose,phase:number,pace:number){
  const {action,t,costume:d}=p
  if(!d||action==='roll'||action==='jump'||action==='dead')return
  const a=phase*2*Math.PI,breathe=Math.sin(p.time*2.22)
  const stride=-Math.cos(a-.18)*pace,run=!!p.sprinting
  const low=d.crouch&&action==='idle'
  s.bend=(low?.62:run?.26:.096)+.019*breathe
  s.crouch=(low?.29:.024)+.014*Math.cos(2*a)*pace
  s.yaw=.17*stride;s.neck=-.51*s.bend
  s.left=grip(.258,low?-.047:run?.088:-.087,(low?.356:.1)-.216*stride,1.28,-.14,.2)
  s.right=grip(-.255,low?-.051:run?.095:-.083,(low?.329:.104)+.24*stride,-.76,d.club?2.1:.16,1.16)
  if(action==='charge'||action==='light'||action==='heavy'||action==='kick'){
    const hit=action==='charge'?0:windowed(.09,.4,.47,.91,t),heavy=action==='heavy'||action==='charge'
    s.crouch=.07
    s.bend=.18+.16*hit;s.yaw=(heavy?.53:.32)*(2.1*hit-1)
    s.left=grip(.15,.44,.29,1,0,.1)
    s.right=grip(-.225+.21*hit,.33+.084*hit,heavy?.032+.69*hit:.24+.49*hit,-.3,d.club?1.51*hit:.06,.73)
    if(action==='kick'){s.bend-=.59*hit;s.right.z=.35;s.yaw=.31*hit}
  }
  const u=d.time
  if(d.scene==='escape'){
    const sit=1-ease(11.66,13.15,u),flinch=windowed(9.5,9.84,10.51,11.75,u)
    s.crouch=.78*sit
    s.bend+=.44*flinch+.54*windowed(11.4,12.13,12.37,13.15,u)
    s.neck+=sit*(.39-.47*ease(6,9.74,u))+.29*flinch
    s.yaw+=.18*Math.sin(.96*u)*sit
    s.left.y+=.28*sit+.26*flinch;s.left.z+=.28*sit
    s.right.y+=.19*sit+.31*flinch;s.right.z+=.27*sit
    s.right.x+=.12*flinch
  }
  if(d.scene==='armour'){
    const study=windowed(.62,1.17,2,2.47,u),chest=windowed(1.92,2.37,2.73,3.14,u)
    const glove=windowed(2.77,3.22,3.69,4.29,u),pin=windowed(3.89,4.39,5.19,5.53,u)
    const helm=windowed(5.12,5.83,6.12,6.98,u),place=ease(5.86,6.71,u)
    s.neck=.21*study+.28*glove+.32*helm-.09*ease(8.3,9.44,u)
    s.yaw=.17*glove+.21*pin
    s.bend=.08+.21*study+.086*glove
    s.left=grip(.28-.146*glove-.56*pin-.134*helm,.026+.35*chest+.32*glove+.43*pin+.86*helm-.2*place*helm,
      .148+.17*chest+.23*glove+.061*pin+.084*helm,1.27,-.21,.12)
    s.right=grip(-.278+.16*glove+.113*helm,.011+.37*study+.35*chest+.36*glove+.84*helm-.2*place*helm,
      .121+.57*study+.17*chest+.25*glove+.098*helm,-.76,.11,1.1)
    const draw=windowed(7.49,8.22,8.48,9.51,u)
    if(u>7.46)s.right=grip(-.299-.19*draw,-.057+.35*draw,.178+.25*draw,-.587,mix(1.941,.5,draw),1.14)
    if(u>6.98)s.left=grip(.287,.041+.24*windowed(6.98,7.5,7.79,8.45,u),.218,1.184,-.19,.148)
  }
}
