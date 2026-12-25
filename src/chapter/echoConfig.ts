import type { Action } from '../bindings.ts'
import type { Block } from './layout.ts'

// Order, labels and physical landmarks of Echoes of the Past.
export const lessons = {
  move:   ['Follow', 'forward','left','backward','right'],
  jump:   ['Vault', 'jump'],
  crouch: ['Duck', 'crouch'],
  hide:   ['Slip past', 'crouch'],
  sprint: ['Sprint', 'sprint'],
  gear:   ['Recover', 'interact'],
  follow: ['Training circle', 'forward','left','backward','right'],
  light:  ['Strike', 'attack'],
  heavy:  ['Hold · release', 'attack'],
  block:  ['Raise shield', 'block'],
  lock:   ['Lock on', 'lock'],
  roll:   ['Dodge roll', 'roll'],
  parry:  ['Deflect', 'parry'],
  wrath:  ['Wrath', 'wrath'],
  salute: ['Salute'],
  done:   ['']
} satisfies Record<string,[string,...Action[]]>
export type Lesson=keyof typeof lessons
export const sequence=Object.keys(lessons) as Lesson[]
export const route={
  meet:{x:1,z:115.4}, rubble:{x:1,z:112,w:3,d:.38},
  grille:{x:0,z:110,w:10,d:.28}, clearance:1.48,
  cover:[{x:1,z:107.8},{x:1.14,z:104.15}],
  patrol:{x:1.03,z:105.88},lookout:{x:2.26,z:105.88},
  refuge:{x:2.55,z:104}, race:{x:2.7,z:99,w:3.6,d:.24},
  raceStart:103.6, deadline:1.08, reopen:1.3,
  circle:{x:-2,z:85}, dummy:{x:-2,z:82.8},
  trio:[{x:-3.65,z:83.5},{x:-2,z:82.4},{x:-.35,z:83.5}],
  rollStart:.58,parrySkipAfter:3,
  spar:{x:-3.58,z:81.56},wind:1.42, slash:.4, repeat:8
}
export const barrels:Block[]=route.cover.map(p=>({...p,w:.9,d:1.74,kind:'barrel',area:'corridor'}))
