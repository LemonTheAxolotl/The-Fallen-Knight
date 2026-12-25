// World units are metres. All action times are in simulation seconds.
export const T = {
  step: 1 / 120, catchUp: .1, wall: 12, radius: .37, enemyRadius: .68,
  knight: { hp: 100, stamina: 100, potions: 3, maxPotions: 3, walk: 4.25, sprint: 6.65, drain: 8,
    regen: 24, delay: .6, jump: .74, jumpHeight: 1.05, drink: .9, heal: 40,
    parry: .18, miss: .58, guardBreak: .82, hurt: .36, blockSpeed: 2, blockArc: 1.32 },
  roll: { duration: .65, distance: 3.5, cost: 25, safe: .10, perfectEnd: .20,
    unsafe: .35, queue: .15, minimum: .57, plant: .23, buff: 1.5, multiplier: 1.5, slowTime: .16, slowRate: .34 },
  charge: .35,
  wrath: { max: 100, cost: 50, wind: 1.5, recovery: .65, radius: 5, damage: 150,
    light: 2, heavy: 5, perfect: 10, parry: 15, hurt: 5, interrupt: 50 },
  light: { cost: 12, damage: 20, duration: .52, reach: 2.25, advance: .36, arc: 1.19 },
  heavy: { cost: 30, damage: 48, duration: .86, reach: 2.6, advance: .62, arc: 1.34 },
  rising: { cost: 12, damage: 20, duration: .50, reach: 2.25, advance: .46, arc: .87 },
  blade: { start: .22, end: .54, width: .13 },
  boss: { hp: 600, intro: 1.65, approach: 2.38, turn: 2.82, attackAt: 2.46,
    circle: .55, stagger: 1.55, phase2: .60, phase3: .25, shed: 1.42, comboGap: .58 },
  chop: { wind: 1, duration: .34, recovery: 1.2, damage: 35, drain: 40, reach: 3.6, advance: .58, commit: .32 },
  sweep: { wind: .7, duration: .43, recovery: 1.05, damage: 20, drain: 20, reach: 3.65, arc: 1.60, commit: .26 },
  dash: { wind: .9, duration: .82, recovery: 1.32, damage: 25, speed: 11.2, commit: .34 },
  slam: { wind: 1.2, duration: .42, recovery: 1.44, damage: 30, radius: 10, speed: 8.35, commit: .46 },
} as const
export type Attack = 'chop' | 'sweep' | 'dash' | 'slam'
export type Strike = 'heavy' | 'light' | 'rising'
