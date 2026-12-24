import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { World, FixedClock } from '../src/world.ts'
import { neutral, type Controls } from '../src/knight.ts'
import { angle, bell, distance, dummy, type Point } from '../src/motion.ts'
import { T, type Attack } from '../src/tuning.ts'
import { FollowCamera } from '../src/camera.ts'
import { Input, defaults } from '../src/input.ts'

const keys = (input: Partial<Controls> = {}) => ({ ...neutral(), ...input })
const count = (w: World, cue: string) => w.events.filter(e => e.name === cue).length
const near = (actual: number, expected: number, tolerance = 1e-7) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≈ ${expected}`)

function run(w: World, seconds: number, input: Partial<Controls> = {}) {
  const c = keys(input)
  for (let i = 0; i < Math.round(seconds / T.step); i++) w.step(c)
}

function walkTo(w: World, target: Point, stop: number) {
  for (let i = 0; i < 10 / T.step && distance(w.player, target) > stop; i++)
    w.step(keys({ z: 1, yaw: angle(w.player, target) }))
  assert.ok(distance(w.player, target) <= stop)
}

// Position the fighters only. All contacts below go through the production
// movement, weapon sweeps and combat resolver, including the timing fixtures.
function duel(attack?: Attack, gap = 2.4) {
  const w = new World()
  w.start()
  w.mode = 'duel'
  w.boss.z = 0
  w.player.z = gap
  if (attack) w.boss.begin(w, attack)
  else w.boss.set('stagger', 10)
  return w
}

test('walk to the dummy, strike, ring the bell and start a fully stocked duel', () => {
  const w = new World()
  w.step(keys({ interact: true }))
  assert.equal(w.mode, 'practice')
  walkTo(w, dummy, 2)
  w.step(keys({ attack: true, yaw: angle(w.player, dummy) }))
  run(w, .6, { yaw: angle(w.player, dummy) })
  assert.equal(count(w, 'hit'), 1)
  assert.equal(w.wrath, 0)
  walkTo(w, bell, 1.7)
  assert.ok(w.nearby)
  w.player.hp = 40
  w.player.potions = 0
  w.player.stamina = 9
  w.step(keys({ interact: true }))
  assert.equal(w.mode, 'intro')
  assert.deepEqual([w.player.hp, w.player.stamina, w.player.potions], [100, 100, 3])
  run(w, T.boss.intro - T.step)
  assert.equal(w.boss.state, 'intro')
  run(w, T.step)
  assert.equal(w.mode, 'duel')
  assert.equal(w.boss.state, 'approach')
})

test('all eight rolls are normalized and camera-relative, with distinct idle defaults', () => {
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    const w = new World()
    w.player.z = 0
    // Looking along +X. Screen right is world +Z.
    w.step(keys({ x, z, yaw: Math.PI / 2, roll: true }))
    run(w, .65, { yaw: Math.PI / 2 })
    const length = Math.hypot(x, z)
    near(w.player.x, length ? 3.5 * z / length : 3.5)
    near(w.player.z, length ? 3.5 * x / length : 0)
    assert.equal(w.player.action, 'idle')
    assert.equal(w.player.buff, 0)
    assert.equal(count(w, 'perfect'), 0)
  }
  const w = duel()
  const z = w.player.z
  w.step(keys({ roll: true }))
  run(w, .65)
  near(w.player.z - z, 3.5)
})

test('rolls stop at the boss and walls, and the camera stays upright inside the arena', () => {
  for (const wall of [false, true]) {
    const w = duel()
    if (wall) w.player.z = -11
    const cam = new FollowCamera()
    cam.reset(w)
    w.step(keys({ roll: true, z: 1 }))
    for (let i = 0; i < 90; i++) {
      w.step(keys())
      cam.update(w, T.step, true)
      const p = w.player, view = cam.view
      assert.ok(Math.abs(p.z) <= T.wall - p.radius)
      assert.ok(distance(p, w.boss) >= p.radius + w.boss.radius - 1e-8)
      assert.ok(Math.abs(view.position.z) < T.wall && Math.abs(view.position.x) < T.wall)
      near(new Vector3(1, 0, 0).applyQuaternion(view.quaternion).y, 0)
      assert.ok(new Vector3(0, 1, 0).applyQuaternion(view.quaternion).y > 0)
    }
    near(w.player.z, wall ? -T.wall + w.player.radius : w.player.radius + w.boss.radius)
    assert.equal(w.player.action, 'idle')
  }
})

// A 5 ms test clock represents all four requested ages exactly. First measure
// the real axe's first damaging frame, then time a fresh input against that frame.
function contact(age: number, attack: 'chop' | 'sweep' = 'chop') {
  const dt = .005, reference = duel(attack), w = duel(attack)
  let impact = 0
  while (!reference.boss.spent && impact < 400) {
    reference.step(keys(), dt)
    impact++
  }
  assert.equal(reference.player.hp, 100 - T[attack].damage)
  const press = impact - Math.round(age / dt)
  const move = attack === 'chop' ? { roll: true, z: 1 } : { parry: true }
  for (let i = 1; i <= impact; i++) {
    assert.equal(w.boss.spent, false)
    w.step(keys(i === press ? move : {}), dt)
  }
  assert.ok(w.boss.spent, 'a moving hurtbox must actually intersect the axe')
  return w
}

for (const [age, hp, perfect] of [
  [.05, 65, 0], [.10, 100, 1], [.15, 100, 1], [.20, 100, 0],
  [.28, 100, 0], [.35, 65, 0], [.45, 65, 0],
]) test(`real overhead chop meets a fresh roll at ${age.toFixed(2)} s`, () => {
  const w = contact(age)
  assert.equal(w.player.hp, hp)
  assert.equal(w.stats.perfect, perfect)
  assert.equal(w.player.buff, perfect ? 1.5 : 0)
  assert.equal(w.slow > 0, Boolean(perfect))
  if (hp < 100) assert.equal(w.message, age < .1 ? 'Rolled too late' : 'Rolled too early')
  run(w, .15) // Leave the knight in the blade through the rest of its active frames.
  assert.equal(count(w, 'perfect'), perfect)
  assert.equal(w.player.hp, hp)
})

test('one rising counter queues in late recovery and consumes the bonus exactly once', () => {
  const w = contact(.15)
  w.step(keys({ attack: true }))
  assert.equal(w.player.queued, false)
  run(w, .37)
  w.step(keys({ attack: true }))
  w.step(keys({ attack: true }))
  run(w, .13)
  assert.equal(w.player.action, 'rising')
  run(w, .53)
  assert.equal(w.boss.hp, 570)
  assert.equal(w.player.buff, 0)
  w.step(keys({ attack: true }))
  run(w, .53)
  assert.equal(w.boss.hp, 550)
  assert.equal(count(w, 'hit'), 2)
  const expired = contact(.15)
  run(expired, 1.51)
  assert.equal(expired.player.buff, 0)
})

test('roll costs 25 exactly, respects exhaustion and recovers at 24/s after the delay', () => {
  for (const stamina of [24, 24.9, 25]) {
    const w = new World()
    w.player.stamina = stamina
    w.step(keys({ roll: true }))
    if (stamina < 25) {
      assert.equal(w.player.action, 'idle')
      continue
    }
    assert.equal(w.player.action, 'roll')
    near(w.player.stamina, 0)
    run(w, .59)
    near(w.player.stamina, 0)
    run(w, 1.01)
    near(w.player.stamina, 24, T.knight.regen * T.step + 1e-6)
    assert.equal(count(w, 'roll'), 1)
  }
})

test('one blade contact per swing, with no hit behind, beyond reach or through a wall', () => {
  for (const [playerZ, bossZ, expected] of [[2.4, 0, 1], [0, 2.4, 0], [5, 0, 0], [-10.5, -12.5, 0]]) {
    const w = duel()
    w.locked = false
    w.player.z = playerZ
    w.boss.z = bossZ
    w.step(keys({ attack: true }))
    run(w, .1)
    assert.equal(w.boss.hp, 600)
    run(w, .46)
    assert.equal(w.boss.hp, 600 - expected * 20)
    assert.equal(count(w, 'hit'), expected)
    near(w.player.stamina, 88)
  }
})

test('charging commits to a single heavy on release, never a free light or heavy', () => {
  for (const stamina of [100, 25]) {
    const w = duel()
    w.player.stamina = stamina
    w.step(keys({ attack: true, held: true }))
    run(w, .35, { held: true })
    assert.ok(w.player.ready)
    assert.equal(count(w, 'ready'), 1)
    assert.equal(w.boss.hp, 600)
    run(w, .5)
    assert.equal(w.boss.hp, stamina >= 30 ? 552 : 600)
    assert.equal(count(w, 'light'), 0)
    assert.equal(count(w, 'heavy'), stamina >= 30 ? 1 : 0)
    if (stamina >= 30) near(w.player.stamina, 70)
    assert.ok(w.player.stamina >= 0)
  }
})

test('shields stop frontal cuts only, unblockables bypass them and empty guards break', () => {
  for (const attack of ['sweep', 'chop', 'dash', 'slam'] as const) {
    const w = duel(attack)
    run(w, 1.58, { block: true })
    const blockable = attack === 'sweep' || attack === 'chop'
    assert.equal(w.player.hp, blockable ? 100 : 100 - T[attack].damage)
    if (blockable) assert.equal(w.player.stamina, 100 - T[attack].drain)
  }
  const rear = duel('chop')
  rear.locked = false
  rear.player.yaw = 0
  run(rear, 1.24, { block: true, yaw: 0 })
  assert.equal(rear.player.hp, 65)
  const broken = duel('chop')
  broken.player.stamina = 40
  run(broken, 1.24, { block: true })
  assert.equal(broken.player.stamina, 0)
  assert.equal(broken.player.action, 'hurt')
  assert.equal(count(broken, 'break'), 1)
  const before = broken.player.x
  run(broken, 1, { x: 1 })
  assert.ok(broken.player.x > before)
})

test('a timely parry staggers the Executioner, an early parry leaves the knight exposed', () => {
  const parry = contact(.12, 'sweep'), missed = contact(.22, 'sweep')
  assert.equal(parry.boss.state, 'stagger')
  assert.equal(parry.stats.parries, 1)
  assert.equal(parry.player.hp, 100)
  assert.equal(missed.player.hp, 80)
  assert.equal(missed.stats.parries, 0)
})

test('a charge into the wall staggers the boss and a jump clears the ground wave', () => {
  const dash = duel('dash')
  dash.boss.z = 7
  dash.player.z = 10
  run(dash, .61)
  run(dash, .9, { x: 1 })
  assert.equal(dash.boss.state, 'stagger')
  assert.equal(dash.player.hp, 100)
  const slam = duel('slam')
  run(slam, 1.1)
  slam.step(keys({ jump: true }))
  run(slam, 1.6)
  assert.equal(count(slam, 'wave'), 1)
  assert.equal(slam.player.hp, 100)
})

test('a potion heals only after the drink completes and never after death', () => {
  for (const hp of [40, 90]) {
    const w = duel()
    w.player.hp = hp
    w.step(keys({ potion: true }))
    run(w, .89)
    assert.equal(w.player.hp, hp)
    run(w, .03)
    assert.equal(w.player.hp, Math.min(hp + 40, 100))
    assert.equal(w.player.potions, 2)
  }
  const w = duel('chop')
  w.player.hp = 30
  run(w, .8)
  w.step(keys({ potion: true }))
  run(w, 2)
  assert.equal(w.mode, 'lost')
  assert.equal(w.player.hp, 0)
  assert.equal(count(w, 'healed'), 0)
})

test('three potions heal 40 HP each, refuse full health and exhaust exactly once', () => {
  const w = duel()
  assert.equal(w.player.potions, 3)
  for (let remaining = 2; remaining >= 0; remaining--) {
    w.step(keys({ potion: true }))
    assert.equal(w.player.action, 'idle')
    assert.equal(w.player.potions, remaining + 1)
    w.player.hp = 60
    w.step(keys({ potion: true }))
    assert.equal(w.player.potions, remaining)
    assert.equal(w.player.duration, .9)
    // At 120 Hz, 108 accumulated ticks can land just below 0.9 seconds.
    run(w, T.knight.drink + T.step)
    assert.equal(w.player.hp, 100)
    assert.equal(w.player.action, 'idle')
  }
  w.player.hp = 60
  w.step(keys({ potion: true }))
  assert.equal(w.player.action, 'idle')
  assert.equal(w.player.potions, 0)
  assert.equal(w.player.hp, 60)
  assert.equal(count(w, 'healed'), 3)
})

test('starting or restarting the boss encounter refills the three-potion capacity',()=>{
  const w=new World()
  w.player.potions=0
  w.start()
  assert.equal(w.player.potions,3)
  w.player.potions=1
  w.player.hp=45
  w.start()
  assert.equal(w.player.potions,3)
  assert.equal(w.player.hp,100)
})

test('30 and 60 fps give the same roll, sprint cost and timing, with bounded catch-up', () => {
  function simulate(fps: number) {
    const w = new World(), clock = new FixedClock()
    w.step(keys({ roll: true, z: 1 }))
    let end = 0
    for (let i = 0; i < fps; i++) clock.run(1 / fps, dt => {
      w.step(keys(), dt)
      if (!end && w.player.action === 'idle') end = w.time - T.step
    })
    const travel = 7 - w.player.z
    const stamina = w.player.stamina
    for (let i = 0; i < fps; i++) clock.run(1 / fps, dt => w.step(keys({ sprint: true, z: 1 }), dt))
    return [travel, end, stamina - w.player.stamina]
  }
  const result = simulate(30)
  assert.deepEqual(result, simulate(60))
  near(result[0], 3.5)
  near(result[1], .65)
  near(result[2], 8)
  near(new FixedClock().run(30, () => {}), T.catchUp)
})

test('held Shift rolls once and blur, hidden tab and pointer loss clear all inputs', t => {
  // Exercise the real input listeners with Node event targets. Browser pointer
  // capture itself is checked separately in the playable build.
  const doc = Object.assign(new EventTarget(), { hidden: false, pointerLockElement: null as EventTarget | null })
  const win = new EventTarget()
  const canvas = Object.assign(new EventTarget(), { focus() {} })
  Object.assign(globalThis, { window: win, document: doc })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'document')
  })
  const input = new Input(canvas as unknown as HTMLCanvasElement, defaults, () => input.stop(), () => {})
  const cam = new FollowCamera(), w = new World()
  const down = (code: string, repeat = false) => doc.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat }))
  const read = () => input.read(cam, false, T.step)
  input.activate()
  down('ShiftLeft')
  for (let i = 0; i < 180; i++) {
    if (i % 10 === 0) down('ShiftLeft', true)
    w.step(read())
  }
  assert.equal(count(w, 'roll'), 1)
  for (const cause of ['blur', 'hidden', 'capture']) {
    down('KeyW')
    down('KeyJ')
    down('KeyK')
    down('ShiftRight')
    if (cause === 'blur') win.dispatchEvent(new Event('blur'))
    if (cause === 'hidden') {
      doc.hidden = true
      doc.dispatchEvent(new Event('visibilitychange'))
      doc.hidden = false
    }
    if (cause === 'capture') {
      doc.pointerLockElement = canvas
      doc.dispatchEvent(new Event('pointerlockchange'))
      doc.pointerLockElement = null
      doc.dispatchEvent(new Event('pointerlockchange'))
    }
    assert.equal(input.active, false)
    input.activate()
    assert.deepEqual(read(), neutral())
  }
})

test('C crouches, Q sprints, X and middle click lock, and Ctrl has no gameplay binding',t=>{
  const doc=Object.assign(new EventTarget(),{hidden:false,pointerLockElement:null as EventTarget|null})
  const win=new EventTarget(),canvas=Object.assign(new EventTarget(),{focus(){}})
  Object.assign(globalThis,{window:win,document:doc})
  t.after(()=>{Reflect.deleteProperty(globalThis,'window');Reflect.deleteProperty(globalThis,'document')})
  const input=new Input(canvas as unknown as HTMLCanvasElement,defaults,()=>{},()=>{})
  input.activate()
  const key=(code:string,ctrlKey=false)=>doc.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat:false,ctrlKey}))
  key('KeyC');assert.equal(input.read(new FollowCamera(),false,T.step).crouch,true)
  key('KeyQ');assert.equal(input.read(new FollowCamera(),false,T.step).sprint,true)
  key('KeyX');assert.equal(input.read(new FollowCamera(),false,T.step).lock,true)
  canvas.dispatchEvent(Object.assign(new Event('mousedown'),{button:1}))
  assert.equal(input.read(new FollowCamera(),false,T.step).lock,true)
  key('KeyC',true);assert.equal(input.read(new FollowCamera(),false,T.step).crouch,false)
  input.stop()
})

test('three losses and immediate retries produce fresh actors, timers, stats and cue queues', () => {
  const w = new World(), fresh = new World()
  w.start()
  fresh.start()
  for (let i = 0; i < 3; i++) {
    const previous = w.boss
    run(w, 30)
    assert.equal(w.mode, 'lost')
    assert.equal(count(w, 'defeat'), 1)
    w.start()
    assert.notEqual(w.boss, previous)
    assert.deepEqual(w, fresh)
  }
})

test('the opening chop allows a shoulder roll into a 72-damage heavy counter at 30 or 60 fps', () => {
  for (const fps of [30, 60]) {
    const w = new World(), cam = new FollowCamera(), clock = new FixedClock()
    w.start()
    cam.reset(w)
    let rolled = false, through = false
    for (let frame = 0; frame < fps * 8 && w.boss.hp === 600; frame++) {
      const p = w.player, b = w.boss
      const c = keys({ yaw: cam.yaw })
      if (!rolled && b.state === 'active') {
        assert.equal(b.attack, 'chop')
        c.roll = rolled = true
        c.x = c.z = 1
      } else if (rolled && !through && p.action === 'idle') {
        through = true
        assert.ok(p.z < b.z)
        assert.ok(Math.cos(angle(p, b) - p.yaw) > .95)
        c.attack = c.held = true
      } else if (p.action === 'charge') c.held = !p.ready
      clock.run(1 / fps, dt => {
        w.step(c, dt)
        c.attack = c.roll = false
        cam.update(w, dt, true)
      }, () => w.slow > 0 ? T.roll.slowRate : 1)
    }
    assert.ok(through)
    assert.equal(w.player.hp, 100)
    assert.equal(w.stats.perfect, 1)
    assert.equal(w.boss.hp, 528)
    assert.equal(w.boss.state, 'recover')
    assert.equal(w.player.buff, 0)
  }
})

test('ordinary inputs win all phases, face a double sweep and walk through the open gate', () => {
  const w = new World(), camera = new FollowCamera()
  w.start()
  camera.reset(w)
  const attacks: Attack[][] = [[], [], [], []]
  // Read the attack pose and issue inputs. No changes to combatants or timers.
  for (let i = 0; i < 180 / T.step && w.fighting; i++) {
    const p = w.player, b = w.boss, gap = distance(p, b)
    const c = keys({ yaw: camera.yaw })
    if (b.state === 'wind' && b.clock === 0) attacks[b.phase].push(b.attack)
    if (b.phase === 3 && b.attack === 'sweep' && b.state === 'active') {
      c.block = true
    } else if (p.action === 'idle') {
      if (b.state === 'active' && b.clock <= .05) {
        if (b.attack === 'chop') { c.roll = true; c.x = 1; c.z = 1 }
        if (b.attack === 'sweep' && b.clock > .025) c.parry = true
      } else if (b.state === 'wind' && b.attack === 'dash' && b.clock > .76) {
        c.roll = true
        c.x = 1
      } else if (b.state === 'wind' && b.attack === 'slam' && b.clock > 1.12) {
        c.jump = true
      } else if (['recover', 'stagger', 'shed'].includes(b.state)) {
        if (gap > 2.4) c.z = 1
        else if (b.clock < .54 && p.stamina >= 12) c.attack = true
      } else if (b.state === 'approach' && gap > 2.15) c.z = 1
    }
    w.step(c)
    camera.update(w, T.step, true)
  }
  assert.equal(w.mode, 'won')
  assert.equal(w.boss.hp, 0)
  assert.equal(w.boss.state, 'dead')
  assert.equal(w.locked, false)
  assert.deepEqual(new Set(attacks[1]), new Set(['chop', 'sweep']))
  assert.ok(attacks[2].includes('dash') && !attacks[2].includes('slam'))
  assert.equal(attacks[3][0], 'slam')
  assert.ok(attacks[3].join(',').includes('sweep,sweep'))
  assert.ok(w.stats.perfect > 0 && w.stats.parries > 0)
  for (const cue of ['shed', 'plate', 'victory', 'gate']) assert.equal(count(w, cue), 1)
  const health = w.player.hp, time = w.fightTime
  for (let i = 0; i < 10 / T.step && w.mode === 'won'; i++)
    w.step(keys({ z: 1, yaw: angle(w.player, { x: 0, z: -11 }) }))
  assert.equal(w.mode, 'results')
  assert.equal(w.player.hp, health)
  assert.equal(w.fightTime, time)
})

test('Wrath only builds on confirmed duel actions, with one award per attack', () => {
  const w = duel(), p = w.player
  run(w, 1)
  w.step(keys({attack:true}))
  run(w, .6)
  assert.equal(w.wrath, 2)
  w.step(keys({attack:true,held:true}))
  run(w, .4, {held:true})
  run(w, 1)
  assert.equal(w.wrath, 7)
  const token = {spent:false}
  p.set('roll', T.roll.duration)
  p.elapsed = .15
  w.incoming(token, 'chop')
  w.incoming(token, 'chop')
  assert.equal(w.wrath, 17)
  p.set('parry', T.knight.miss)
  w.incoming({spent:false}, 'sweep')
  assert.equal(w.wrath, 32)
  p.set('block')
  w.incoming({spent:false}, 'sweep')
  assert.equal(w.wrath, 32)
  w.incoming({spent:false}, 'dash')
  assert.equal(w.wrath, 27)
  w.wrath = 99
  p.set('parry')
  w.incoming({spent:false}, 'sweep')
  assert.equal(w.wrath, 100)
  const far = duel(undefined, 8)
  far.step(keys({attack:true}))
  run(far, 2)
  assert.equal(far.wrath, 0)
  far.incoming({spent:false}, 'chop')
  assert.equal(far.wrath, 0)
})

test('Wrath requires full charge and 50 stamina, lands once at 1.5s and resets on retry', () => {
  const w = duel(undefined, 5), p = w.player
  w.wrath = 99
  w.step(keys({wrath:true}))
  assert.equal(p.action, 'idle')
  w.wrath = 100
  p.stamina = 49.9
  w.step(keys({wrath:true}))
  assert.equal(p.action, 'idle')
  p.stamina = 50
  w.step(keys({wrath:true}))
  assert.equal(p.stamina, 0)
  run(w, 1.5-T.step, {roll:true,attack:true,wrath:true})
  assert.equal(p.action, 'wrath')
  assert.equal(w.boss.hp, 600)
  w.step(keys())
  assert.equal(w.boss.hp, 450)
  assert.equal(w.wrath, 0)
  assert.ok(w.wrathImpact)
  run(w, 1)
  p.set('parry')
  w.incoming({spent:false}, 'sweep')
  assert.equal(w.wrath, 0)
  w.step(keys({wrath:true}))
  assert.equal(count(w,'wrathImpact'), 1)
  assert.equal(w.boss.hp, 450)
  w.start()
  assert.equal(w.wrathImpact, undefined)
  assert.equal(w.wrath, 0)
  assert.equal(w.player.stamina, 100)
})

test('a damaging hit cancels Wrath and costs exactly 50 charge, leaving a second chance', () => {
  const w = duel('chop')
  w.wrath = 100
  w.step(keys({wrath:true}))
  run(w, 1.65)
  assert.equal(w.player.hp, 65)
  assert.equal(w.player.stamina < 100, true)
  assert.equal(w.wrath, 50)
  assert.equal(w.wrathImpact, undefined)
  assert.equal(w.boss.hp, 600)
  assert.equal(count(w,'wrathCancel'), 1)
  w.boss.set('stagger', 5)
  w.wrath = 100
  w.step(keys({wrath:true}))
  run(w, 1.5)
  assert.equal(w.boss.hp, 450)
})

test('Wrath is radial, spends a miss outside five metres, and can finish the duel', () => {
  for(const gap of [5.001, 4.999]){
    const w = duel(undefined,gap)
    w.player.yaw = 0
    w.locked = false
    w.boss.hp = 150
    w.boss.phase = 3
    w.wrath = 100
    w.step(keys({wrath:true}))
    run(w, 1.5)
    assert.ok(w.wrathImpact)
    assert.equal(w.boss.hp, gap>5?150:0)
    assert.equal(w.mode, gap>5?'duel':'won')
    assert.equal(count(w,'victory'), gap>5?0:1)
  }
})
