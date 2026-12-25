import { angle, clamp, distance, smooth } from '../motion.ts'
import { jumpLift, type Pose } from '../poses.ts'
import { T } from '../tuning.ts'
import type { World } from '../world.ts'
import { route } from './echoConfig.ts'
import type { Tutorial } from './tutorial.ts'

// Sample each short performance on simulation time. The apparition has no
// Body, inventory or AI and cannot trigger gameplay events.
export function demonstration(w:World,e:Tutorial){
  const p=w.player,id=e.id,a=e.age,pi=Math.PI
  const t=e.spar?.timer??(id==='salute'||id==='roll'?a:a%route.repeat)
  const m={x:1,y:0,z:117.2,yaw:0,action:'idle',t:0,sprinting:false,moveZ:0,moveX:0,rollYaw:0,
    gesture:undefined as Pose['gesture'],alpha:smooth(t/.32)*smooth((route.repeat-t)/.45)}
  function walk(x:number,z:number,toX:number,toZ:number,start:number,duration:number){
    const f=clamp((t-start)/duration)
    m.x=x+(toX-x)*f;m.z=z+(toZ-z)*f
    m.yaw=Math.atan2(toX-x,toZ-z)
    m.moveZ=f>0&&f<1?Math.hypot(toX-x,toZ-z)/duration:0
  }
  function act(name:string,start:number,length:number){
    if(t>=start&&t<start+length){m.action=name;m.t=(t-start)/length}
  }
  switch(id){
    case 'move':
      walk(.22,117.15,1,route.meet.z,1.52,1.02)
      m.yaw=angle(m,p)*(1-smooth((t-1.08)/.46))+m.yaw*smooth((t-1.08)/.46)
      m.gesture='beckon';m.t=smooth((t-.24)/.3)*smooth((1.21-t)/.28)
      break
    case 'jump':
      walk(.21,114.85,.21,110.86,.23,1.35)
      act('jump',.74,T.knight.jump)
      if(m.action==='jump')m.y=jumpLift(m.t)
      break
    case 'crouch':
      walk(2.06,111.34,2.06,109.16,.57,1.32)
      m.gesture='duck';m.t=smooth((t-.16)/.4)
      break
    case 'hide':{
      const f=e.hideRun<0?-1:a-e.hideRun
      m.gesture='duck';m.t=1
      if(f<0){m.x=1;m.z=109.23;m.yaw=-2.32}
      else{
        const u=clamp(f/.8),v=clamp((f-.8)/2.65)
        m.x=1+1.56*u;m.z=109.23-5.17*v
        m.yaw=pi*(.5+.5*smooth((f-.56)/.42));m.moveZ=v===1?0:1.95
      }
      break
    }
    case 'sprint':
      walk(2.68,103.27,2.68,97.43,.16,.89)
      m.sprinting=true
      break
    case 'gear':{
      const g=e.goal(w)
      m.x=g.x-1.38;m.z=g.z+1.31;m.yaw=angle(m,p)
      m.gesture='beckon';m.t=smooth(t/.4)*smooth((1.8-t)/.35)
      break
    }
    case 'follow':walk(.73,84.53,-2,85,.38,1.42);break
    case 'roll':{
      const u=(t-route.rollStart)/T.roll.duration
      m.x=route.circle.x+T.roll.distance*(smooth(u)-.5)
      m.z=route.dummy.z;m.yaw=pi;m.rollYaw=-pi/2
      act('roll',route.rollStart,T.roll.duration)
      m.alpha*=smooth((2.5-t)/.48)
      break
    }
    case 'parry':{
      m.z=route.spar.z+1.68;m.x=route.spar.x;m.yaw=pi
      m.alpha*=e.spar!.demo?smooth((3.07-t)/.4):0
      act('parry',.38+route.wind+.066,T.knight.miss)
      break
    }
    case 'salute':
      m.x=e.farewell.x-1.28*(1-smooth(t/1.18));m.z=e.farewell.z
      m.yaw=pi/2+(angle(m,p)-pi/2)*smooth((t-.83)/.53)
      m.moveZ=t<1.13?1.16:0
      m.gesture='salute';m.t=smooth((t-1.22)/.53)
      m.alpha*=smooth((3.24-t)/.83)
      break
    default:
      m.x=-3.52;m.z=83.97;m.yaw=angle(m,route.dummy)
      if(id==='light')act('light',.55,T.light.duration)
      if(id==='heavy'){act('charge',.46,.84);act('heavy',1.3,T.heavy.duration)}
      if(id==='block')act('block',.46,1.82)
      if(id==='lock'){
        const f=smooth((t-.4)/2)
        m.x=-2-1.83*Math.cos(.82*f);m.z=82.8+1.83*Math.sin(.82*f)
        m.yaw=angle(m,route.dummy);m.moveX=f>0&&f<1?-.88:0
      }
      if(id==='wrath'){m.x=-2;m.z=85.3;m.yaw=pi;act('wrath',.39,T.wrath.wind);act('wrathRecovery',1.89,.65)}
      m.alpha*=smooth((3.28-t)/.52)
  }
  if(id!=='salute')m.alpha*=.23+.77*smooth(distance(m,p)/.82)
  return m
}
