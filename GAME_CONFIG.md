# The Fallen Knight · v0.3 configuration

Open **Play The Fallen Knight.html** to play the current export. Edit the TypeScript files below to change the game. Run `pnpm run dev --port 5186` for live development, then `pnpm run check`, `pnpm test` and `pnpm run build` to replace the offline file and dist. See README.md for setup. The backup before the prisoner overhaul is checkpoints/before-prisoner-escape.zip.

## Chapter II

The pre-development source and export backup is `checkpoints/before-whispering-woods.zip`. Extract it into a separate folder to inspect the previous version. All chapter-specific modules below are in `src/woods/`. Positions use metres, with road distance D equal to negative world Z.

| Module | Settings and responsibilities |
| --- | --- |
| `layout.ts` | Change `sites` for checkpoint spawns, `objects` for interactions and `gates` for thorn barriers. `span`, `trail`, `lane` and `elevation` shape the road and fork. `terrain`, `pillars`, `tents`, `huts`, `bridges` and `trees` define collision. |
| `grove.ts` | Deterministic scenery, tree meshes, ruins, water, props, light shafts and instanced 24 m sections. Change the range in `Grove.update` for distance and detail. |
| `encounters.ts` | Each spawn lists encounter, species, X and D. The encounter plus D is its persistent reward ID. Keep this pair unique and stable for existing saves. |
| `enemies.ts` | Each `spec` takes name, HP, damage, speed, reach, wind-up, recovery, gold, radius and visual scale. Adjust detection, shield drain and active time in the shared defaults. |
| `ai.ts` | Pursuit, attacking limit, pack command, circling, lunge speed, bandit evade, teleport and Treant attacks. Arrow physics use `src/chapter/combat.ts` and `src/chapter/enemies.ts`. |
| `boss.ts` | Each move lists warning, wind-up, active duration, recovery and damage. `patterns` sets attack order. Phase changes occur at 840 and 360 HP. Summon cooldown is 32 seconds. Edit ranges, chains and wave speed in `Guardian`. |
| `forest.ts` | Barrier conditions, interaction distance, letter and survivor text, checkpoint healing, chest gold (65), den gold (130), cave gold (100), encounter rewards and sanctuary entry. |
| `objectives.ts` | Location titles, compass targets, prompts and objective conditions. When moving a location, update these ranges and the matching trigger in `forest.ts`. |
| `merchant.ts`, `upgrades.ts` | Edit the goods rows for key, label, price, purchase cap and displayed gain. Keep the gains in sync with `applyUpgrades` and the immediate health/stamina grants in `buy`. A potion costs 20. Sword +5 costs 100 (four ranks), health +15 costs 120 (four), stamina +15 costs 100 (three) and flask +1 costs 200 (two). Heartwood adds 20 HP once. |
| `abilities.ts` | `dash` sets 5 m travel, 30 stamina, 8 s cooldown and 0.25 s transit. The shrine check uses the starting position. Change the default V in `src/bindings.ts`, the touch icon and position in `src/touchArt.ts`. Legacy default drag moves to B or another free key. A customized V on another action stays assigned. |
| `saves.ts` | `fallen-woods-v1` stores rest, currency, ranks, ability, unique defeated and looted IDs, statistics, seal and practice unlock. Imports completed Ironhold v2/v3 via `src/chapter/checkpoints.ts`. Practice skips persistence. Replay starts a fresh encounter list and keeps gold, upgrades, Heartwood, the seal and dash. |
| `cinema.ts`, `view.ts`, `models.ts` | Sequence lengths, dialogue, camera shots, Golden Echo, dash trail, effects, warnings, rig pooling and animations. `src/interface.ts` contains chapter selection, shop, results and HUD labels. |

Run `node --experimental-strip-types --test tests/woods.test.ts` for focused checks. The two traversal tests use normal movement and resolve nearby enemies directly. The guardian combat test drives the real controls with an upgraded character. Run the full suite and rebuild both HTML exports after tuning.

## Chapter I

**Touch and graphics** · Edit `src/mobileSettings.ts` for defaults and the radial dead zone. `src/touchArt.ts` defines the action emblems, thumb positions and collision spacing. `src/touch.ts` tracks each pointer and drives the Echo hand prompts. `src/input.ts` merges touch with keyboard and mouse actions. `src/touch.css` handles safe areas, UI sizes and portrait rotation. `src/quality.ts` sets rendering budgets and the automatic thresholds. All controls use the existing combat simulation.

**Echoes of the Past** uses `src/chapter/echoConfig.ts` for lesson order, key actions, landmarks and timings. The Echo rolls once after `route.rollStart` seconds. Any completed roll advances the lesson. Only the parry lesson uses the harmless guard in `sparring.ts`. After `route.parrySkipAfter` undeflected training hits, the HUD offers Skip Challenge. `tutorial.ts` handles completion, skips and local progress in `ironhold-echo-v1`. `echoMotion.ts` and `echoView.ts` control demonstrations, scenery and projected prompts. Run `node --experimental-strip-types --test tests/tutorial.test.ts` for focused checks.

All paths in this section start in **src/chapter/**. Distances are metres, times are simulation seconds and angles are radians. X grows to the right when facing the exit, Y points up and Z decreases toward the forest.

| Change | File and field |
| --- | --- |
| Prison Guard, Archer or Heavy Guard | enemies.ts → enemies.guard, enemies.archer, enemies.heavy |
| Life and hit strength | hp and damage, respectively 60/10, 40/12, 120/20 |
| Patrol and pursuit | speed in m/s, detect in metres, tactics.patrol as a fraction of speed, tactics.turn in radians/s. ai.ts returns to patrol past 1.9 times detection range. |
| Attacks | reach, wind, active, cooldown and drain. Cooldown is the recovery after the active phase. parry enables sword parries. tactics.swordArc is the half angle of the attack. tactics.commit is the final time without tracking. |
| Shield, stun and lock-on | tactics.shieldArc is the half angle. tactics.stagger and tactics.death set parry stun and fall durations. tactics.lockRange controls lock-on distance. combat.ts → hurtSoldier sets shield break, stagger and counter rules. |
| Body size | scale controls the rig and radius controls collision. Change both together. |
| Group pressure | tactics.maxMelee counts melee attackers winding up or swinging across the chapter, currently two. |
| Projectiles | tactics.arrowSpeed, arrowLife and arrowRadius. combat.ts → fire sets launch height and aim. projectiles tests the path against the walls and moving knight every step. |
| Placement and patrol endpoints | spawns.ts → spawns rows use [kind, startX, startZ, patrolX, patrolZ]. Both points should be inside the same room on open paving. The start sets the home area for clear rewards and gates. |
| Money and potion chances | enemies.ts → gold and drop per kind. Drop is a probability from 0 to 1. loot.ts → collect uses a 1.1 m radius and leaves excess flasks in place. Gold is a chapter score. |
| Route | layout.ts → rooms is ordered from cell to forest. south must equal the previous north. half is half-width, height is wall height, rise is the signed elevation change. Keep the sum of rises zero before the original court. |
| Doors | gate is the centre X on the north edge. width is the opening. Omit requirement for an open passage. clear requires all home enemies defeated. key opens on collecting the storage key. equipped opens when the knight has his armour. rest requires the fire, victory the Gatekeeper. chapter.ts → doors sets the clearance threshold. |
| Props and barriers | layout.ts → blocks and add calls specify area, kind, X, Z, width and depth. geometry.ts handles collision and visibility. ironhold.ts uses the same blocks for art. Keep spawn and pickup points outside them. |
| Stairs, interactions and thresholds | layout.ts → sites.steps, start, key, fire, rest, engage, finish, interact and gateTime. ground(z) interpolates the walkable slope. The court centre stays at the origin to preserve the original boss simulation. |
| Objectives and text | objectives.ts → tasks, progress, prompts and goals. dialogue.ts holds the subtitles and ending. |
| Films | cinematics.ts → length, blast, sounds, Film.advance. The 18 s escape and 11 s equipment sequence each have a shared finish and skip path. direction.ts holds shot coordinates and framing. Audio is synthesized in src/sound.ts. |
| Stealth | stealth.ts → sense sets vision half-angle, crouch range, noise and search duration. The two corridor watchmen investigate before pursuit. After the armoury, ai.ts retains the combat encounters. Crouch speed and input are in src/knight.ts and src/input.ts. |
| Prisoner | equipment.ts → unarmed strike records, club bonus and equip. prisoner.ts builds clothing, hands and head and poses the shared rig. src/actors.ts → fit, dress and displayArmour control transfers from the stand. |
| Scenery | cell.ts builds the breach, animated rubble and furnishings. workshop.ts builds the supplies and armour displays. layout.ts → sites controls key, club and stand positions. |
| Save and respawn | checkpoints.ts → ironhold-escape-v3, with v2 campfire migration. chapter.ts → save records stage, equipped, key, club, gold, charge, cleared rooms, completed objective count and chapter completion. Positions come from sites.start, armoury and rest. Death rolls combat back to the checkpoint. |
| Character art and animation | uniform.ts for equipment, soldier.ts → pose for state timing, view.ts for actor pooling, labels, loot and arrows. Shared skeletal animation is in src/actors.ts and src/poses.ts. |
| Environment | ironhold.ts → build for construction, lamps for torch budget, update for visibility. src/arena.ts owns the courtyard and forest, reusable masonry, flame shader, chains, banners and materials. |

## Combat and controls

- **src/tuning.ts** holds the fixed step and catch-up cap, knight HP, stamina recovery, potion count and capacity, heal and drink time, jump, sprint, parry, block, roll windows, counter, sword costs and arcs. Set knight.potions and knight.maxPotions together for a full starting inventory.
- **T.wrath** holds the charge changes, cost, interrupt loss, wind-up, recovery, radius and damage. **src/world.ts** handles charge and incoming damage. **src/knight.ts** starts and completes the ability. Ordinary encounters allow recharging. The courtyard allows one completion. Practice retries start empty. **src/wrathFx.ts**, **src/effects.ts** and **src/sound.ts** handle presentation.
- **T.boss**, **T.chop**, **T.sweep**, **T.dash** and **T.slam** control the Gatekeeper. Change attack order in **src/executioner.ts** → patterns. **src/world.ts** → start sets the standalone practice duel. **src/chapter/chapter.ts** triggers the same boss from continuous movement.
- **src/bindings.ts** defines action names, primary and secondary defaults, display labels, conflict swaps and shortcut warnings. Keyboard bindings use physical codes. Mouse buttons use Mouse0 through Mouse4. Escape is reserved. **src/input.ts** handles capture, gameplay input and the ironhold-preferences local storage entry. **src/controlMenu.ts** manages the draft and confirmation dialog. **src/interface.ts** reads applied bindings for the HUD, tutorials and prompts. **tests/bindings.test.ts** exercises each slot.
- **src/camera.ts** holds exploration framing and lock-on. **src/main.ts** sets render resolution budgets and dispatches sound and camera cues. **src/style.css** controls menus and bars.

## Developer controls

Start Vite and open [the local development session](http://127.0.0.1:5186/?dev&inspect). Choose New Escape and skip the intro. Pause before opening the browser console. Run one command at a time. Click the scene to return keyboard focus. These commands are excluded from the production export.

```js
ironhold.areas
ironhold.go('armoury')
ironhold.spawn('archer')
ironhold.encounter('yard', ['guard','guard','heavy'])
ironhold.go('camp')
ironhold.go('court')
ironhold.go('forest')
observeDuel()
```

- **go** starts a disposable chapter at the selected entrance with prior rooms cleared. Area IDs are cell, corridor, armoury, yard, ascent, tower, descent, camp, court and forest.
- **spawn** adds a guard, archer or heavy in nearby open space before the boss fight. **encounter** loads the selected area with only the listed enemies. Use a combat room with enough space. These sessions suppress checkpoint writes.
- **observeDuel** requires the inspect flag and returns a detached snapshot. No developer flags are needed to play.
- **tests/chapter.test.ts** covers patrols, doors, arrows, melee slots, damage, Wrath, loot, saves and the forest finish. **tests/combat.test.ts** and **tests/rig.test.ts** cover the original encounter and character rigs.
