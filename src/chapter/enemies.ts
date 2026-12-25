export const enemies={
  guard:{name:'Prison Guard',hp:60,damage:10,speed:2.3,detect:9,reach:2.12,wind:.69,active:.27,cooldown:1.08,drain:15,parry:true,gold:8,drop:.3,scale:1,radius:.39},
  archer:{name:'Archer',hp:40,damage:12,speed:1.85,detect:15,reach:14,wind:1.14,active:.2,cooldown:1.95,drain:12,parry:false,gold:12,drop:.4,scale:.96,radius:.37},
  heavy:{name:'Heavy Guard',hp:120,damage:20,speed:1.87,detect:12,reach:2.48,wind:1.08,active:.36,cooldown:1.45,drain:32,parry:true,gold:25,drop:.5,scale:1.18,radius:.5}
} as const
export type Kind=keyof typeof enemies
export const tactics={maxMelee:2,turn:3.8,commit:.25,patrol:.38,stagger:1.4,death:1.25,swordArc:1.19,
  arrowSpeed:11,arrowLife:2.2,arrowRadius:.09,shieldArc:1.1,lockRange:16}
