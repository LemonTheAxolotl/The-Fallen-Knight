import * as T from 'three'
import { Smith, shield } from '../guard.ts'
import type { Kind } from './enemies.ts'

type Finish=[number,number]
const steel:Finish=[0x696d6f,0],trim:Finish=[0xc39a5d,2],red:Finish=[0x942e20,4],
      hide:Finish=[0x573322,3],oak:Finish=[0x975831,6],cord:Finish=[0xceb684,4]

export function uniform(kind:Kind,metal:T.Material,head:T.Group,spine:T.Group,gear:T.Group){
  const heavy=kind==='heavy',archer=kind==='archer'
  const dye:Finish=archer?[0x64432b,4]:heavy?[0x561514,4]:[0x802722,4]
  const hood=new Smith(),coat=new Smith()
  if(archer){
    hood.loft([hide,dye,dye,dye], [[.02,.155,.173,-.016],[.047,.152,.185,-.002],[.137,.117,.147,-.02],
      [.178,.064,.104,-.05],[.195,.018,.039,-.097]],20)
    hood.loft(dye,[[-.198,.189,.114,-.094],[-.09,.144,.115,-.084],[.045,.149,.138,-.05]],18)
    coat.loft([hide,oak,trim],[[.193,.078,.075,-.218,.064],[.214,.089,.085,-.218,.064],
      [.531,.095,.088,-.225,.135],[.565,.1,.09,-.225,.14]],16)
    for(let i=0;i<8;i++){
      const x=.11+.033*(i%4),z=-.194-.055*(i%2),y=.75+.035*(i%3)
      coat.wire(oak,[x,.51,z],[x+.045,y,z],.006)
      coat.wire(red,[x+.03,y-.068,z],[x+.045,y,z],.017,4)
    }
    const bow=new Smith()
    for(const sign of [-1,1]){
      for(let i=0;i<14;i++){
        const end=(n:number):[number,number,number]=>[0,sign*n*.062,.07-.35*(n/14)**2+.08*Math.sin(n*.53)]
        bow.wire(i===3||i>11?trim:i<3?hide:oak,end(i),end(i+1),.029-.0012*i)
      }
      bow.wire(cord,[0,sign*.868,-.207],[0,0,-.39],.003)
    }
    bow.mesh(metal,gear)
  }else if(heavy){
    hood.loft([trim,steel,trim],[[.012,.131,.169],[.029,.132,.171],[.072,.125,.144],[.081,.125,.145]],24)
    for(let i=-7;i<=7;i++){
      const a=i*.15,z=.15*Math.sin(a)-.03,y=.13*Math.cos(a)
      hood.wire(i%3?red:dye,[0,y,z],[0,y+.12,z-.04],.031)
    }
    for(let i=-2;i<=2;i++)hood.wire(trim,[i*.029,-.113,.15],[i*.034,-.026,.184],.006)
    const plate=shield()
    for(let i=0;i<plate.surface.length;i++)if(plate.surface[i]===6){
      plate.rgb.splice(3*i,3,.24,.024,.018)
    }
    plate.mesh(metal,gear).scale.set(1.37,1.19,1)
  }else{
    hood.loft([trim,steel,steel,trim],[[.021,.208,.21],[.033,.207,.214],[.076,.125,.134],
      [.085,.122,.13],[.096,.119,.128]],24)
    hood.loft(steel,[[.096,.114,.125],[.162,.063,.073],[.197,.016,.021]],20)
    for(let i=0;i<12;i++)hood.spot(trim,.125*Math.sin(i*.524),.074,.134*Math.cos(i*.524),.006)
  }
  coat.loft([dye,dye,trim],[[.487,.184,.18],[.539,.214,.185],[.598,.158,.156],[.61,.157,.154]],24)
  coat.loft([dye,trim,dye],[[.065,.137,.142,.018],[.265,.204,.184,.022],[.286,.211,.187,.022],[.468,.217,.174,.015]],20)
  coat.wire(trim,[0,.3,.217],[0,.447,.202],.016)
  coat.wire(trim,[-.06,.399,.207],[.06,.399,.207],.012)
  for(const s of [-1,1]){
    coat.quad(dye,[s*.139,.136,.164],[s*.11,-.295,.208],[0,-.354,.217],[0,.136,.173])
    coat.wire(trim,[s*.133,.13,.166],[s*.105,-.294,.21],.006)
  }
  hood.mesh(metal,head);coat.mesh(metal,spine)
}
