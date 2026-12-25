# The Fallen Knight · v0.3 The Whispering Woods

## Play

Open **Play The Fallen Knight.html** in Chrome or use the hosted build. Stay in the same browser and location as your original save. **Chapter Selection → II · The Whispering Woods** unlocks after walking through Ironhold’s gate. Completed Chapter I saves unlock it automatically. The Chapter I results screen also offers **Continue Adventure**.

Follow the compass, clear the wolves and use **E** beside the fire to save. Trade with the hooded merchant. Take the western fort road or the eastern den path, or explore both. In the village, find the survivor. At the shrine, copy the golden knight’s dash. The final sanctuary saves a separate retry point. Winning unlocks **Antler King Practice** in Chapter Selection and chapter replay with your upgrades.

**Echoes of the Past** starts after the prison collapse. Follow the golden knight and copy his movements. Pause with **Esc** to skip one challenge or the entire tutorial. Choose **Settings → Replay Tutorial** for a separate practice run that leaves your campaign and tutorial progress intact.

Open **Play The Fallen Knight.html** in a desktop browser with WebGL 2. This single-file edition works offline and needs no installation. It was tested directly from disk in Chrome on Windows. The live development preview is at [127.0.0.1:5186](http://127.0.0.1:5186/) while its server is running.

Choose **New Escape**. Watch the prison collapse or press **Space** to skip. Head through the breach and tap **C** to crouch. Stay behind the crates or along the right wall. A gold question mark means a guard is investigating. Break line of sight to hide. Running attracts attention.

Use **E** for the glowing armoury key by the storage lantern. A wooden club is optional. Follow the arrow and press **E** beside your armour. Watch the recovery sequence or skip with **Space**. The original knight returns with three potions. Fight through the watch and yard, break the Heavy Guard’s shield with charged strikes and rest with **E** at the fire. After defeating the Gatekeeper, walk through the open gate into the forest.

**Continue** and death restore the latest checkpoint in this browser. The prison cell, equipment recovery and campfire are checkpoints. The key and club are saved on pickup. New Escape replaces the previous save when the opening ends. Use the same browser, profile and file location or web address. Without local storage, the checkpoint lasts for the current run only.

**Boss Practice** keeps the original practice dummy and bell. Walk diagonally forward and right and press **E** at the bell. **Retry Duel** skips practice. The campaign save stays intact.

## Controls

**Touch** · Open the hosted game in a landscape WebGL 2 browser. Drag the left stick to move, swipe the open right side to look around, and tap the sword to strike. Hold and release for a heavy strike. Hold the shield to block. Sprint, crouch and lock-on toggle. The hand appears near usable objects. Use the double bar to pause and the triangle to skip films.

In **Settings → General**, choose Automatic, Mobile or Desktop input. **Settings → Mobile** adjusts button size, opacity, joystick size, camera sensitivity and handedness. Choose **Arrange controls**, drag the circles, then save. Left-handed mode mirrors the camera and stick areas. Settings stay on this browser and origin. On phones use the hosted `dist/` build, since file previews may block JavaScript.

To test on a phone or tablet on the same private Wi-Fi, open a terminal in the project folder and run `pnpm exec vite preview --host 0.0.0.0`. Open the printed **Network** address in Safari or Chrome. This shares the built game on the network until you press **Ctrl+C** in the terminal. Use a trusted network.

Open **Settings → Controls** from the main menu or pause menu. Select a primary or secondary binding and press a key or mouse button. Escape cancels capture. Choose **Swap** to resolve conflicts or **×** to clear a secondary. **Apply** saves immediately in this browser, independently of campaign saves. **Cancel** discards changes. **Reset to Defaults** takes effect on Apply. Some browser and system shortcuts cannot be intercepted.

The table and examples use the defaults. In-game prompts and the Field Guide reflect your applied controls.

| Action | Input |
| --- | --- |
| Move relative to the camera | W A S D |
| Look around when unlocked | Mouse or arrow keys. If capture is unavailable, hold B and drag with the left mouse button. |
| Spectral Dash | V or the double-chevron button after unlocking at the shrine. Aim with movement. Costs 30 stamina and recharges in 8 seconds. |
| Sprint | Hold Q while moving. |
| Roll | Tap Shift with a direction. No direction rolls backward when locked, forward when free. |
| Crouch or stand as a prisoner | Tap C, then use the movement keys. Sprint cancels crouch. |
| Punch or use a collected club | Left click or J, hold and release for a heavy blow |
| Kick as a prisoner | F |
| Jump or skip a cinematic | Space |
| Quick strike | Tap left mouse or J |
| Heavy strike | Hold left mouse or J for 0.35 seconds, then release |
| Raise shield | Hold right mouse or K |
| Parry | F |
| Toggle lock-on | X or middle mouse button |
| Drink one potion | R |
| Wrath of the Fallen | Press G at 100% charge with at least 50 stamina |
| Take the key, club or equipment, rest or ring the practice bell | E |
| Pause and release the mouse | Esc. Choose **Resume** to continue. |
| Navigate menus | Tab or up/down, Enter to select, left/right to adjust sliders, Space for checkboxes |

On a trackpad, J and K replace both mouse buttons. Control-click is never required. **Settings** also offers sensitivity, volume, reduced shake, graphics presets and optional attack warnings. Automatic graphics adapts to sustained frame times on touch devices. Reload after changing presets to refresh startup texture sizes and antialiasing. Preferences are stored locally when the browser allows it.

## Wrath of the Fallen

Once equipped, the gold bar fills against guards, archers and the Gatekeeper. Light and rising hits give 2%, heavy hits 5%, perfect dodges 10% and parries 15%. Taking damage costs 5%. The dummy gives no charge.

Press **G** to spend 50 stamina. A hit during the 1.5-second wind-up cancels the slam and costs 50 charge in total. A completed slam deals 150 damage once to each unobstructed enemy within 5 metres. You can recharge before the courtyard. Charge carries into the boss fight, which allows one completed slam, even on a miss. Campfire respawns restore saved charge. Boss Practice retries start empty.

## Learn the first chop

1. Let the Executioner come to you. Watch the axe head. As it begins to drop, press **W + D + Shift** together and release. A straight roll into his chest stops short.
2. A single bell note, a gold edge and a moment of slow motion mark a perfect dodge. The camera turns to face his exposed back.
3. Once upright, hold **J** until **Heavy ready**, then release for 72 damage. For a faster counter, tap **J** in the last 0.15 seconds of the roll to queue a rising cut.

A clear roll travels 3.5 m in 0.65 seconds and costs 25 stamina. Contact during 0.10 to just before 0.35 seconds avoids damage. Only actual contact from 0.10 to just before 0.20 grants a counter. A miss preserves the bonus until its 1.5 seconds expire. The next successful strike consumes it.

| Tell | Response |
| --- | --- |
| Raised axe, pause, chop | Roll sideways or past a shoulder. A frontal block costs 40 stamina. |
| Twist for a sweep | Block facing the boss, dodge, or parry within 0.18 seconds before impact. |
| Digs in a boot, double horn | Sidestep the unblockable charge. A wall collision staggers him. |
| Both arms high, double horn | Jump or roll through the expanding wave. It bypasses the shield. |

Watch for the shoulder plate coming off at 60% health and a ground slam at 25%. A pause between sweeps can signal a second swing. Leave stamina for defence. A broken guard staggers you. A potion heals up to 40 HP after 0.9 uninterrupted seconds.

## Develop and rebuild

See [GAME_CONFIG.md](GAME_CONFIG.md) for level editing, enemy tuning, save details and developer controls. [The v0.1 backup](checkpoints/before-ironhold-v02.zip) includes the previous game and source.

The installed tools used Node 24 and pnpm 11. From the project directory, use a Node 24 environment with pnpm on PATH.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm run dev --port 5186
```

The development server binds to loopback. Stop it with Ctrl+C in its terminal. To produce both release formats and preview the standard web distribution, run the following in a separate terminal.

```sh
pnpm run build
pnpm run preview
```

- **dist/** is the Vite production website. Serve this folder over HTTP using the URL printed by the preview command. The module-based `dist/index.html` needs a server.
- **Play The Fallen Knight.html** is created by `scripts/standalone.mjs`. It embeds the compiled game, styles, fonts, crest and licences for direct local opening. Vite's size advisory comes from keeping the renderer and game in one module for this export.
- **src/tuning.ts** contains combat values. **world.ts**, **knight.ts**, **executioner.ts** and **motion.ts** run at 120 simulation steps per second, with at most 0.1 seconds of catch-up per frame. **input.ts** and **camera.ts** handle controls and viewing.
- **arena.ts** builds the walls, gate, practice props, lights, weather and forest. **paving.ts**, **mist.ts** and **reflections.ts** provide the wet stones, ground mist and metal reflections.
- **guard.ts**, **armour.ts**, **finishes.ts** and **mantle.ts** contain the original knight and Executioner models, surface treatments and animated wool. **actors.ts** solves the limbs and ground contact using the animation curves in **poses.ts**. All meshes and materials are generated locally.
- **effects.ts** draws combat effects. **sound.ts** synthesizes the audio after a user gesture. **interface.ts** and **style.css** define menus and the HUD.
- **tests/combat.test.ts** checks real axe contacts, resources, retries, the camera and a control-driven win. **tests/rig.test.ts** checks foot planting, roll clearance, grip position, blade reach, animation transforms and framing. For development browser checks only, append `?inspect` to the dev URL. `window.observeDuel()` returns an isolated snapshot and is omitted from production.
- Runtime libraries and fonts are bundled locally. See **public/licenses/** for Three.js, Vite, Cinzel and Source Sans 3 notices. There is no AI service, account, asset server or network requirement for the portable game.

## Review the visual update

Open [review/index.html](review/index.html) for the matched views, a grayscale switch and an 18-frame sequence through a perfect dodge into a rising cut. The [capture notes](review/NOTES.md) record the camera setup and performance measurements. To revisit the previous build, extract [the checkpoint](checkpoints/prison-bell-before-overhaul.zip) into a separate directory and open its portable game there.

Future campaign work is in [ROADMAP.md](ROADMAP.md). To direct the next revision, describe what you tried in the courtyard, what happened and how you want it to feel.
