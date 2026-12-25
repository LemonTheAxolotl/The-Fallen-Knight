export const lines=['The prison was behind me.',"But the king's reach extended far beyond its walls.",'These woods were once sacred.','Now, even the trees whispered his name.','CHAPTER II\nTHE WHISPERING WOODS']
export class Sequence{
  kind:'road'|'rise'|'seal'
  time=0
  constructor(kind:Sequence['kind']){this.kind=kind}
  get duration(){return this.kind==='road'?18:this.kind==='rise'?5:12}
  get caption(){
    return this.kind==='road'?lines[Math.min(4,Math.floor(this.time/3.6))]:this.kind==='rise'?'THE ANTLER KING':
      this.time<6?'You escaped his prison, knight...\nbut you have yet to escape his kingdom.':this.time<9?'Royal seal received':'CHAPTER II COMPLETE\nTHE WHISPERING WOODS'
  }
}
