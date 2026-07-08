# WatchPacman

Classic PAC-MAN for the **Huawei Watch 3 / Watch 3 Pro** (HarmonyOS wearable),
built for the round 466×466 watch face and controlled entirely by finger
movement anywhere on the screen — no buttons, no D-pad.

![Gameplay](docs/screenshot-playing.png)

## Controls

The whole clock face is the controller:

- **Swipe / drag anywhere** — Pac-Man turns in the direction the finger moves.
  A continued drag can issue several turns without lifting the finger
  (every ~22 px of movement re-arms the steering).
- Moving the finger **opposite to the current direction** makes Pac-Man
  reverse instantly.
- **Tap** — start the game, pause, resume, or restart after game over.

## Gameplay

- 15×15 maze designed to fit inside the round display (fully connected,
  no dead ends), with a wrap-around tunnel across the middle row.
- 108 pellets + 4 power pellets per level; clearing the board flashes the
  maze and advances to a faster level.
- Four ghosts with the classic personalities: Blinky chases you, Pinky
  ambushes ahead of you, Inky flanks, Clyde is shy. They alternate
  scatter/chase waves and turn blue when you eat a power pellet
  (200/400/800/1600 points for a chain).
- 3 lives, extra life at 10,000 points, high score persisted on the watch,
  haptic feedback for power pellets, captures and deaths.
- The game auto-pauses when the watch face turns off.

## Project layout

FA-model JS UI application (compatible SDK 6, target 8), the app model
supported by the Huawei Watch 3 series.

```
entry/src/main/js/MainAbility/
  common/maze.js    maze layout + walkability helpers
  common/game.js    engine: movement, ghost AI, swipe steering, rendering
  common/device.js  guarded @system.vibrator / @system.storage wrappers
  pages/index/      canvas page: game loop timer + touch event glue
```

`common/game.js` and `common/maze.js` are plain ES modules with no device
dependencies, so the whole engine can be driven headless (e.g. under Node)
for testing.

## Building

1. Open the project in **DevEco Studio 3.x** (with the HarmonyOS SDK,
   API 6+ wearable platform installed).
2. Sign with your own certificate (AppGallery Connect → HAP Provision) —
   `build-profile.json5` intentionally ships without signing material.
3. Build the HAP: `Build > Build Hap(s)/APP(s)`, or `hvigorw assembleHap`.
4. Install on the watch over the paired-phone bridge or with
   `hdc app install entry-default-signed.hap` when the watch is connected
   in developer mode.
