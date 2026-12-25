import { Euler, Quaternion, Vector3, type Object3D } from 'three'
import { ease, windowed, type Stance } from '../poses.ts'
import { bladeLength } from '../guard.ts'

// All contact points are in the knight's local ground plane, outside the
// pelvis hierarchy. During the hold, only the hands leave these grips.
// Twist about the blade's own Y axis, keeping its point at ground height.
const gripHeight=1.16
const swordAngle=new Quaternion().setFromEuler(new Euler(Math.acos(-gripHeight/bladeLength),-2.74,0,'YXZ'))
  .multiply(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),1.42))
const shieldAngle=new Quaternion().setFromEuler(new Euler(.04,.7,.065,'YXZ'))
const palm=new Quaternion().setFromEuler(new Euler(1.32,0,0))
export class RestPose {
  t:number
  sit:number
  constructor(t:number,s:Stance){
    this.t=t
    this.sit=windowed(2,3,5.8,6.61,t)
    const brace=windowed(1.19,1.99,6.17,7,t)
    const warm=windowed(2.63,3.45,4.82,5.56,t)
    s.crouch+=.389*brace+.347*this.sit
    s.advance-=.056*brace+.105*this.sit
    s.bend+=.47*brace-.21*this.sit+.11*warm+.024*Math.sin(t*3.2)*warm
    s.neck+=.12*warm+.08*brace
    s.lean+=.12*windowed(1.42,1.98,2.12,2.85,t)-.09*windowed(5,5.45,5.7,6.25,t)
  }
  place(body:Vector3,sword:Object3D,shield:Object3D){
    const t=this.t
    const plant=windowed(.7,1.25,5.72,6.94,t)
    const lift=1-windowed(1.25,1.49,5.72,6.23,t)
    sword.position.lerp(new Vector3(-.52,gripHeight+.235*lift,.045).sub(body),plant)
    sword.quaternion.slerp(swordAngle,plant)
    const tip=new Vector3(0,bladeLength,0).applyQuaternion(sword.quaternion)
    sword.position.y=Math.max(sword.position.y,.0003-body.y-tip.y)
    const lay=windowed(1.19,1.98,5.78,6.8,t)
    shield.position.lerp(new Vector3(.496,.434,-.062).sub(body),lay)
    shield.position.y=Math.max(shield.position.y,.434-body.y)
    shield.quaternion.slerp(shieldAngle,lay)
  }
  hands(hand:Object3D,dir:number){
    const t=this.t
    const release=dir>0?windowed(2,3.12,5.12,5.76,t):windowed(1.54,2.93,5,5.66,t)
    const drift=Math.sin(t*3.8+dir)*.025
    hand.position.lerp(new Vector3(dir*(.16+drift),.406+.027*dir+drift,.741+drift),release)
    hand.quaternion.slerp(palm,release)
  }
  feet(foot:Object3D,body:Vector3,dir:number){
    const t=this.t
    const step=windowed(2.03+.11*dir,2.93+.07*dir,5.97+.08*dir,6.56+.09*dir,t)
    foot.position.lerp(new Vector3(dir*.222,.1022,.516+.084*dir).sub(body),step)
    foot.position.y+=.048*Math.sin(step*Math.PI)
    foot.rotation.x-=.29*step
    foot.rotation.y+=dir*.16*step
  }
}
