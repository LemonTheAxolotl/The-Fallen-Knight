import {Soldier} from '../chapter/soldier.ts'
function spec(name:string,hp:number,damage:number,speed:number,reach:number,wind:number,cooldown:number,gold:number,radius=.42,scale=1){
  return {name,hp,damage,speed,reach,wind,cooldown,gold,radius,scale,active:.34,detect:16,drop:0,parry:true,drain:damage+5}
}
export const beasts={
  wolf:spec('Grey Wolf',40,10,4.3,3.85,.89,1.32,15,.45),
  alpha:spec('Alpha Wolf',100,20,4.8,4.8,1.13,1.4,55,.6,1.36),
  bandit:spec('Forest Bandit',80,15,2.8,2.1,.72,1.12,23),
  bow:{...spec('Bandit Archer',50,12,2.35,14,.95,1.6,23),parry:false},
  knight:spec('Corrupted Knight',150,25,1.92,2.54,1.08,1.53,42,.53,1.15),
  shade:spec('Forest Wraith',75,18,2.48,2.32,.88,1.34,37),
  wood:spec('Ancient Treant',250,30,1.68,3.9,1.42,1.9,95,.97,1.85),
  king:spec('The Antler King',1200,28,2.66,4.7,1.07,1.47,180,1.29,2.95)
}
export type Species=keyof typeof beasts
export class Beast extends Soldier{
  species:Species;id:string;camp:string;turn=0;timer=0;flash=0;mark?:{x:number,z:number}
  constructor(type:Species,x:number,d:number,group:string,id:string){
    super(type==='bow'?'archer':type==='knight'?'heavy':'guard',x,-d)
    this.spec={...beasts[type]} as unknown as Soldier['spec']
    this.hp=this.spec.hp;this.radius=this.spec.radius;this.species=type;this.id=id;this.camp=group
  }
  override get shield(){return this.species==='knight'&&(this.state==='pursue'||this.state==='patrol')&&this.timer<=0}
  get wolf(){return this.species==='wolf'||this.species==='alpha'}
}
