# The Fallen Knight · Visual review

[Open the local gallery](index.html) to compare the two versions, check luminance and step through the first counter. Open any frame to see its full-size image.

## Repeating the comparison

The attachment contained the written brief. No separate reference screenshots were available, so the starting views were rendered from the original project. The original source and offline edition are preserved together in [the checkpoint](../checkpoints/prison-bell-before-overhaul.zip).

Use either version's Actor and Arena with the same settings for both passes.

| Parameter | Setting |
| --- | --- |
| Canvas | 1280 × 720, pixel ratio 1, antialiasing on, PCF shadows |
| Actor | Guard at (0, 0, 7), idle at 2.4 seconds, stationary, no hit or bonus |
| Guard yaw | 0 front, π rear, −π/2 side |
| Camera | Eye (0, 1.836, 10.52), target (0, 1.17, 6.64), vertical FOV 52°, near 0.045, far 125 |
| Scene | Practice objects visible, gate shut, no boss, no HUD, standard graphics |
| Action study | Fixed camera, roll progress 0.46, travel angle −π/4 relative to the knight |

The front, rear and side pairs use this same fixed camera, regardless of the original exploration offset. The separate practice pair uses each version’s own starting camera and HUD. The boss and sequence frames were captured from the running game on the standard preset with lock-on active and a controlled frame clock. The first twelve frames sample the roll at approximately 50 ms intervals of simulation time. The final six show the rising strike. J was tapped during the last 0.15 seconds of the roll.

## Performance sample

Windows, headless Chrome, Intel Iris Xe via ANGLE and Direct3D 11. The same rear practice view was animated at 1280 × 720 using a 1/60 s pose and arena update per requested frame. Each pass discarded 40 warm-up frames, then measured 240 consecutive browser animation-frame intervals. Low uses the game's 0.82 render scale. The times include browser scheduling and display cadence. There is no game simulation, HUD or active fight in this sample.

| Pass | Elapsed | Effective FPS | Median frame | 90th percentile | Draws | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original](before-cadence.json) | 4.00 s | 60.0 | 16.7 ms | 16.9 ms | 50 | 113,408 |
| [Updated](after-cadence.json) | 4.67 s | 51.4 | 16.7 ms | 33.3 ms | 68 | 220,304 |
| [Updated low](lower-cadence.json) | 4.12 s | 58.3 | 16.7 ms | 16.8 ms | 68 | 220,296 |

The update adds more detailed silhouettes, fitted armour, denser paving, physically based surfaces and light scattering near the ground. Shared materials, instanced masonry, static geometry batches and a single paving mesh limit draw calls. Low halves shadow map width and height, reduces rain and mist and scales the drawing buffer without changing the character meshes or animation. These are short measurements on one machine. Full fights, other browsers and other GPUs can differ.

## Verification

- The original and revised game logic, movement and boundaries, combat tuning, input and preferences, sound and effects files were compared by hash and matched.
- TypeScript, the 23 existing gameplay tests, five rig tests and the production build passed. The rig tests include all eight rolls into a rising cut, walking and sprinting foot contacts, scale and framing, and weapon reach.
- Scripted Chrome play covered the practice target, prompt, bell, perfect dodge, 30-damage rising counter, 72-damage charged counter, defeat, three retries, all boss phases, victory, the gate, results and a return to practice. Browser inputs and frame scheduling drove the fight. Combatants and damage were never edited.
- The production single-file copy was opened offline. Keyboard start, the bell, pause and resume, pointer-lock loss, blur, fallback camera drag and the unavailable-WebGL message were exercised.
- The hosted Vite production build also passed a separate Chrome check from the [title screen](title.jpg) through Play, the bell, the boss introduction and pause. There were no console errors or failed asset requests.
- Visual review covered both silhouettes, cloth motion, props, grayscale, the dodge and first counter. The cape is procedurally animated. Intersections in every possible equipment pose, wall angle or fast input combination have not been exhaustively ruled out. macOS and physical trackpad input were not tested.
