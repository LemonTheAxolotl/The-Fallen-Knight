import { T } from './tuning.ts'
import { clamp, smooth } from './motion.ts'

export interface Pose {
  restTime?:number
  time:number; dt:number
  action:string; t:number
  moveX:number; moveZ:number; rollYaw:number
  gold:boolean; phase:number; hit:number
  landing?:number
  sprinting?:boolean
  gesture?:'salute'|'beckon'|'duck'
  costume?:import('./chapter/prisoner.ts').Costume
}

// Grip channels are relative to the pelvis. Angles describe the long axis of
// the weapon (yaw, inclination from vertical, and twist around its own haft).
export const grip=(x:number,y:number,z:number,yaw:number,pitch:number,twist:number,gap=0)=>
  ({x,y,z,yaw,pitch,twist,gap})
type Grip=ReturnType<typeof grip>
export const ease=(a:number,b:number,t:number)=>smooth((t-a)/(b-a))
export const windowed=(a:number,b:number,c:number,d:number,t:number)=>ease(a,b,t)*ease(d,c,t)
export const mix=(a:number,b:number,x:number)=>a+(b-a)*x
// The rig loads against the ground for 80 ms. Keep the simulation's
// original apex, descent and touchdown, including its collision timing.
export function jumpLift(t:number){
  const rise=clamp((t-.108)/(.5-.108))
  return T.knight.jumpHeight*(t<.5?rise*(2-rise):4*t*(1-t))
}
export const settleTime=.26
function blend<K extends Record<string,number>>(a:K,b:K,t:number) {
  const result={...a}
  for(const k in a) result[k]=mix(a[k],b[k],t) as K[typeof k]
  return result
}
// Piecewise cubic curves are used during anticipation and recovery. Active
// sword and axe arcs use the exact linear sweep from the simulation instead.
function keys(t:number,...poses:[number,Grip][]) {
  for(let i=1;i<poses.length;i++){
    const [t0,a]=poses[i-1], [t1,b]=poses[i]
    if(t<=t1)return blend(a,b,ease(t0,t1,t))
  }
  return poses[poses.length-1][1]
}
const rest=()=>({
  bend:.064, yaw:0, lean:0, neck:0, offhand:0,
  crouch:0, step:0, advance:0, sway:0, tuck:0, jump:0,
  right:grip(-.299,-.057,.178,-.587,1.941,1.14),
  left:grip(.287,.041,.218,1.184,-.19,.148)
})
export type Stance=ReturnType<typeof rest>
export function blendStance(a:Stance,b:Stance,x:number):Stance {
  const {right:r0,left:l0,...old}=a, {right:r1,left:l1,...next}=b
  return {...blend(old,next,x),right:blend(r0,r1,x),left:blend(l0,l1,x)}
}

// The right boot takes weight at phase zero. The opposite shoulder leads
// the step, followed a little later by the heavier shield.
export function knightWalk(phase:number,forward:number,pace:number):Stance {
  const s=rest(),a=phase*2*Math.PI
  const drive=forward+.22*(1-forward*forward)
  const swing=-Math.cos(a-.19)*drive*pace
  const shield=Math.cos(a-.34)*drive*pace
  const weight=Math.sin(a-.13)*pace
  s.crouch=.032+.007*Math.cos(2*a+.12)*pace
  s.bend=.092+.006*Math.cos(2*a-.31)*pace
  s.yaw=.036-.084*Math.cos(a)*drive*pace
  s.neck=-.036
  s.lean=.021*weight
  s.sway=-.028*weight
  s.right=grip(-.306,-.051+.009*weight,.157+.055*swing,
    -.036+.018*swing,1.222-.025*swing+.011*weight,1.29)
  s.left=grip(.31,-.066+.009*shield*shield,.054+.068*shield,
    1.45+.033*shield,-.09,.048-.06*shield)
  return s
}

export function guardPose(p:Pose, gait:number, speed:number) {
  const {action,t,time}=p, s=rest(), ready=s.right
  const arm=Math.sin(gait*Math.PI*2)*speed
  const breathe=Math.sin(time*2.39)
  const shift=(1-speed)*Math.sin(time*.751)*Math.sin(time*.371)
  s.sway=.042*shift
  s.lean=-.044*shift
  s.yaw=.105+arm*.21+.065*shift
  s.bend+=speed*.242
  s.right.z+=arm*.182
  s.right.y+=.007*Math.cos(2.5*time)+.087*speed
  s.right.pitch+=.116*speed
  s.left.z-=arm*.144
  s.left.y+=speed*.083+.007*breathe
  s.left.pitch-=speed*.15
  const raised=grip(-.395,.648,.197,-1.38,.214,1.39)
  if(action==='roll') {
    const tuck=s.tuck=windowed(.018,.285,.69,.968,t)
    s.crouch=.315*windowed(0,.168,.787,.969,t)
    s.bend=.074+1.311*windowed(0,.226,.667,1,t)
    s.yaw=.47*tuck
    s.neck=.47*tuck
    s.lean=-.328*tuck
    s.step= -.165*windowed(.728,.817,.873,.97,t)
    s.left=blend(s.left,grip(.299,.025,.29,1.19,-.22,.319),tuck)
    s.right=blend(ready,grip(-.252,.062,.277,-1.37,1.6,1.28),tuck)
  } else if(action==='jump'||(action==='idle'&&p.landing!==undefined&&p.landing<settleTime)){
    const air=action==='jump', u=air?t:1, age=air?0:p.landing!
    const load=windowed(0,.056,.059,.128,u)
    const brace=ease(.82,1,u)
    const absorb=ease(0,.083,age)
    const hold=1-ease(.083,settleTime,age)
    const guard=ease(0,.16,u)*hold
    s.jump=windowed(.115,.455,.54,.977,u)
    s.crouch=.185*load+(.057*brace+.222*absorb)*hold
    s.advance=-.063*load-(.034*s.jump+.083*absorb)*hold
    s.yaw=mix(s.yaw,-.137,guard)
    s.bend=mix(s.bend,.355+.125*s.jump+.06*brace+.268*absorb,ease(0,.078,u)*hold)+.123*load
    s.neck=(.076+.042*s.jump-.135*absorb)*guard
    s.lean*=1-guard
    s.sway*=1-guard
    s.right=blend(ready,grip(-.307,.047,-.051-.061*s.jump,-1.28-1.45*s.jump,1.781,1.44),guard)
    s.left=blend(s.left,grip(.171,.22-.046*absorb,.49+.106*s.jump+.105*absorb,.238,.102,-.054),guard)
  } else if(action==='wrath'||action==='wrathRecovery'){
    // Brace, gather the hilt in both hands, then drive through the hips.
    const recover=action==='wrathRecovery'
    const u=recover?1:t, release=recover?ease(.22,1,t):0
    const lift=ease(.18,.64,u), cut=ease(.835,1,u), weight=1-release
    const brace=windowed(0,.2,.22,.54,u)
    s.offhand=ease(.075,.235,u)*(recover?1-ease(.32,.76,t):1)
    s.crouch=(.14*brace+.325*cut)*weight
    s.step=.28*ease(.06,.42,u)*weight
    s.bend=mix(.064+.22*brace-.235*lift+.925*cut,.064,release)
    s.neck=(.14*lift-.19*cut)*weight
    s.advance=(-.075*lift+.205*cut)*weight
    s.yaw=-.18*brace+.08*cut*weight
    s.sway=s.lean=0
    const planted=grip(-.028,-.075,.646,0,1.92,1.57)
    const gather=grip(-.085,.31,.49,-.08,.35,1.57)
    s.right=recover?keys(t,[.22,planted],[.60,gather],[1,ready]):
      keys(u,[0,ready],[.225,gather],[.57,grip(-.043,.824,.34,0,-.38,1.57)],
        [.837,grip(-.04,.918,.29,0,-.85,1.57)],[.923,grip(-.032,.65,.61,0,.52,1.57)],[1,planted])
    s.left=keys(s.offhand,[0,s.left],[.48,grip(.44,.2,-.05,1.8,0,.13)],
      [1,grip(.095,.203,-.345,Math.PI,-.14,.12)])
  } else if(action==='charge'){
    const draw=ease(0,1,t)
    s.bend=.162-.277*draw
    s.yaw=-.364-.641*draw; s.lean=-.113*draw
    s.crouch=.049+.076*draw; s.advance=-.082*draw
    s.right=keys(t,[0,grip(-.49,.225,.209,-1.02,1.55,1.19)],
      [.58,grip(-.528,.433,.141,-1.276,.86,1.39)],[1,raised])
    s.left=grip(.092,.31,.512,.51,-.12,-.168)
  } else if(action==='light'||action==='heavy'||action==='rising') {
    const arc=T[action].arc, h=action==='heavy', rising=action==='rising'
    const a=T.blade.start, b=T.blade.end, u=clamp((t-a)/(b-a))
    const load=windowed(-.063,.189,.221,.458,t)
    const cut=windowed(.19,.416,.579,.966,t)
    s.crouch=load*(rising?.281:.112)+cut*(h?.148:.079)
    s.advance=-load*.061+cut*(h?.235:.101)
    s.sway=.068*cut-.065*load
    s.step=windowed(.112,.36,.62,.919,t)*(h?.294:.219)
    s.bend=.099+load*(rising?.687:h?-.154:.028)+cut*(h?.402:rising?-.134:.193)
    s.yaw=-load*.964+cut*.995
    s.lean=load*(rising?.308:-.129)+cut*.196
    s.left=keys(t,[0,grip(.228,.342,.428,.69,-.136,-.119)],
      [.22,grip(.136,.347,.541,.5,-.146,-.16)],
      [.435,grip(.652,.187,.017,1.496,-.213,.148)],
      [.615,grip(.453,.118,-.34,1.881,.123,.248)],[.99,s.left])
    const strike=(progress:number)=>{
      const yaw=arc*(2*progress-1)
      const y=rising?mix(.052,.651,progress):mix(h?.531:.381,.104,progress)
      const pitch=rising?mix(1.916,.849,progress):mix(h?1.15:1.399,h?1.917:1.802,progress)
      const reach=(h?.721:.599)
      return grip(-.121+.568*Math.sin(yaw),y,.111+reach*Math.cos(yaw),yaw+.043,pitch,rising?2.137:1.245)
    }
    const prep=rising?grip(-.426,.027,.272,-1.205,1.91,1.782):h?raised:grip(-.537,.336,.11,-1.274,1.506,1.308)
    if(t<a)s.right=blend(prep,strike(0),ease(0,a,t))
    else if(t<=b)s.right=strike(u)
    else s.right=keys(t,[b,strike(1)],[.65,grip(.354,rising?.74:.114,.31,arc+.34,rising?.736:1.885,1.29)],
      [.83,grip(-.151,.253,.586,.124,rising?1.048:2.037,1.18)],[1,ready])
  } else if(action==='block') {
    s.yaw=-.68; s.crouch=.106; s.bend=.247
    s.left=grip(.025,.438,.55,.097,-.119,.017)
    s.right=grip(-.548,.16,.122,-.841,1.048,1.582)
  } else if(action==='parry') {
    const f=windowed(.04,.32,.49,.938,t)
    s.yaw=-.51+.81*f; s.crouch=.067*f; s.advance=.125*f
    s.left=keys(t,[0,grip(-.071,.455,.466,-.348,-.156,.31)],
      [.306,grip(.268,.598,.654,.326,-.512,-.271)],
      [.537,grip(.612,.375,.237,1.264,.134,-.26)],[1,s.left])
    s.right=keys(t,[0,grip(-.464,.204,.218,-.628,.53,1.221)],
      [.26,grip(-.31,.303,.554,.454,.406,1.41)],[1,ready])
  } else if(action==='carryBow'||action==='bow'){
    const draw=action==='bow'?windowed(0,.18,.32,.84,t):0
    const pull=action==='bow'?windowed(.04,.215,.22,.29,t):0
    s.yaw=-.52*draw
    s.right=blend(grip(-.32,.073,.24,0,0,0),grip(-.095,.533,.491-.386*pull,0,0,0),draw)
    s.left=blend(grip(.38,.172,.31,.23,0,.45),grip(.044,.51,.68,0,0,.06),draw)
  } else if(action==='drink') {
    const tip=windowed(.041,.386,.738,.912,t)
    s.bend=-.108*tip; s.neck=-.34*tip
    s.right=keys(t,[0,grip(-.262,.047,.143,0,.147,0)],[.36,grip(-.054,.653,.303,0,-.611,0)],
      [.617,grip(-.046,.768,.238,0,-1.516,0)],[.771,grip(-.048,.749,.251,0,-1.421,0)],
      [.952,grip(-.289,.059,.169,-.232,.18,0)],[1,ready])
  } else if(action==='hurt'){
    const f=windowed(-.15,.21,.324,1,t)
    s.bend=-.438*f; s.lean=.314*f; s.neck=-.255*f
    s.advance=-.185*f; s.crouch=.146*f
    s.left=blend(s.left,grip(.649,.223,.075,1.19,-.58,.537),f)
    s.right=blend(ready,grip(-.539,.495,.037,-1.629,1.88,1.264),f)
  }
  return s
}

export function wardenPose(p:Pose, gait:number, speed:number) {
  const {action,t,time}=p, s=rest()
  const rocking=Math.sin(gait*Math.PI*2)*speed
  const brace=grip(-.023,.236,.471,-1.24,.971,.658,.238)
  s.bend=.133+speed*.19; s.yaw=.132+rocking*.173; s.crouch=.039
  s.right={...brace,x:brace.x+rocking*.055,y:brace.y+.024*Math.sin(time*3),
    z:brace.z+.054*speed,pitch:brace.pitch+.034*rocking}
  if(action==='chop'||action==='slam'){
    const slam=action==='slam'
    const impact=slam?.56:.6, start=slam?.432:.5
    const raise=windowed(0,.296,start,impact,t)
    const chop=windowed(start,impact,.738,.982,t)
    const strain=windowed(.738,.827,.89,1,t)
    s.bend=.109-(slam?.37:.21)*raise+.854*chop+.154*strain
    s.yaw=.117*(1-raise-chop)+.254*strain-(slam?0:.531)*raise
    s.crouch=.036+chop*.218+strain*.047+windowed(0,.083,.126,.25,t)*.119+(slam?0:.062)*raise
    s.advance=chop*.211-raise*.079; s.step=.232*chop
    s.neck=.237*raise-.321*chop
    s.lean=.099*strain
    const lift=slam?grip(0,1.016,.308,0,-.154,1.031,.172):
      grip(-.247,.841,.364,-1.13,.254,-.046,.176)
    const bury=grip(0,-.017,.909,0,1.614,0,.133)
    // Both hands settle at the same overhead pivot before the shoulders fall.
    s.right=keys(t,[0,brace],[.096,grip(-.286,.278,.387,-1.044,.54,.486,.231)],
      [.25,grip(-.144,.807,.401,-.472,.237,.32,.19)],
      [.336,lift],[start-.078,{...lift,y:lift.y+.05}],
      // Let the axe tip and elbows lead the fast downward stroke. The early
      // motion gives the player a cue before the hit test becomes active.
      [start,slam?{...lift,pitch:lift.pitch-.19,y:lift.y+.05}:
        {...lift,pitch:.574,y:.792,yaw:-.689,x:-.159,z:.453}],
      [impact,burst(bury)],[.637,bury],[.755,burst(bury)],[.841,grip(-.103,.104,.78,-.189,1.533,.197,.164)],
      [.942,grip(-.126,.301,.613,-.813,1.126,.518,.209)],[1,brace])
  } else if(action==='sweep'){
    const turn=windowed(0,.421,.5,.7,t)
    const follow=windowed(.5,.7,.754,1,t)
    s.yaw=-1.365*turn+1.432*follow
    s.crouch=.068+.12*windowed(0,.416,.689,.963,t)
    s.sway=-.093*turn+.109*follow; s.bend=.195
    s.advance=.154*windowed(.462,.598,.621,.741,t)
    s.step=.152*windowed(.371,.605,.738,.973,t)
    const cut=(u:number)=>{
      const a=(u*2-1)*T.sweep.arc
      // Centre the cutting bevel (slightly ahead of the haft) on the contact ray.
      return grip(Math.sin(a-.1)*.643,.213-.067*u,Math.cos(a-.1)*.66,
        a-.226,1.648,1.566,.16)
    }
    if(t<.5)s.right=keys(t,[0,brace],[.311,grip(-.469,.329,.194,-1.742,1.589,1.51,.196)],[.5,cut(0)])
    else if(t<=.7)s.right=cut((t-.5)/.2)
    else s.right=keys(t,[.7,cut(1)],[.758,grip(.578,.23,-.169,1.854,1.515,1.57,.157)],
      [.907,grip(.152,.192,.473,.61,.673,1.317,.227)],[1,brace])
  } else if(action==='dash') {
    const dip=windowed(.046,.329,.694,.942,t), charge=windowed(.443,.5,.701,.874,t)
    s.bend=.19+.67*dip; s.lean=-.236*dip
    s.yaw=-.842*dip; s.crouch=.226*dip; s.neck=-.53*dip
    s.advance=.241*charge-.117*dip; s.step=.257*(dip-charge)
    s.right=blend(brace,grip(-.42,.187,.427,-2.13,1.42,.331,.21),dip)
  } else if(action==='intro') {
    const f=windowed(.072,.397,.522,.956,t)
    s.bend=.246-.418*f
    s.crouch=.112*(1-f)
    s.yaw=.216*f; s.neck=-.246*f
    s.right=keys(t,[0,grip(-.247,.057,.52,-.824,1.728,.83,.226)],
      [.431,grip(-.146,.594,.433,-1.006,.586,.164,.212)],
      [.598,grip(-.111,.531,.41,-.965,.539,.141,.21)],[1,brace])
  } else if(action==='stagger'){
    const knock=windowed(-.027,.077,.113,.323,t), reel=windowed(.14,.363,.764,1,t)
    s.crouch=.047+.313*reel; s.advance=-.126*knock
    s.bend=-.578*knock+.913*reel; s.neck=.197*reel; s.lean=.275*reel
    s.right=keys(t,[0,brace],[.083,grip(-.023,.731,.433,-1.145,.575,.173,.172)],
      [.356,grip(-.21,-.152,.543,-.973,1.562,.772,.164)],
      [.778,grip(-.23,-.109,.551,-.91,1.558,.754,.181)],[1,brace])
  } else if(action==='shed') {
    const twist=windowed(.076,.361,.533,.747,t), rear=windowed(.486,.664,.801,1,t)
    s.bend=.094+.372*twist-.492*rear; s.neck=.173*twist-.216*rear
    s.yaw=-.41*twist+.52*rear; s.lean=-.247*twist+.232*rear
    s.crouch=.134*twist+.053
    s.right=keys(t,[0,brace],[.29,grip(-.087,.441,.39,-1.355,.761,.41,.216)],
      [.507,grip(.122,.491,.4,-1.417,.814,.531,.203)],
      [.667,grip(-.147,.311,.422,-1.196,1.014,.632,.202)],[1,brace])
  }
  return s
}

const burst=(hold:Grip)=>({...hold,y:hold.y-.015,pitch:hold.pitch+.011})
