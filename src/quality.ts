import type { Graphics, Quality } from './mobileSettings.ts'

export const budgets={
  low:{pixels:530000,ratio:1,shadow:512,rain:420,range:17,scenery:21},
  medium:{pixels:1080000,ratio:1.28,shadow:768,rain:960,range:23,scenery:29},
  high:{pixels:2250000,ratio:1.5,shadow:1024,rain:1820,range:30,scenery:42}
}
export function initialQuality(mode:Graphics,mobile:boolean):Quality{
  if(mode!=='auto')return mode
  if(!mobile)return 'high'
  const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
  return (memory&&memory<=4)||navigator.hardwareConcurrency<=4?'low':'medium'
}
// Ignore long pauses and scene changes. Reduce work only after sustained
// pressure. A long, fast run can recover one tier without rapid oscillation.
export class AutoQuality{
  seconds=0;frames=0;fast=0
  sample(dt:number,q:Quality):Quality{
    if(dt<=0||dt>.24)return q
    this.seconds+=dt;this.frames++
    if(this.seconds<3)return q
    const rate=this.frames/this.seconds
    this.seconds=this.frames=0
    this.fast=rate>57?this.fast+1:0
    if(rate<28)return q==='high'?'medium':'low'
    if(this.fast>=5){this.fast=0;return q==='low'?'medium':'high'}
    return q
  }
}
