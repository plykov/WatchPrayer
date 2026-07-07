# WatchPrayer

A prayer companion for the **Huawei Watch 3 / Watch 3 Pro** (HarmonyOS,
wearable). It stores a library of prayers and *narrates* them to guide
the devotee: each line is highlighted in turn at a natural reading pace,
a gentle vibration marks every line change (so you can pray with eyes
closed), and prayers that ship with a recorded narration are voiced
aloud.

## Features

- **Prayer library** — 8 built-in prayers (The Lord's Prayer, Hail Mary,
  Psalm 23, Glory Be, Serenity Prayer, Prayer of St. Francis, Morning
  Offering, Evening Thanksgiving), plus custom prayers persisted on the
  watch via `@system.storage` (`common/store.js` exposes
  `addCustomPrayer` / `removeCustomPrayer`).
- **Guided narration** — the player shows the previous, current, and
  next line; the current line advances automatically, paced by word
  count and your chosen reading speed. Tap to pause/resume, swipe
  up/down to skip lines, swipe right to leave. The screen stays on
  during a session.
- **Haptic guidance** — a short vibration on each line, a long one at
  the end of the prayer (`ohos.permission.VIBRATE`).
- **Audio narration** — prayers with a recording under
  `entry/src/main/resources/rawfile/audio/` are played aloud through the
  watch speaker. The Watch 3 exposes no text-to-speech API to
  third-party apps, so unvoiced prayers are narrated silently
  (highlighting + haptics). See `rawfile/audio/README.md`.
- **Settings** — reading pace (slow/medium/fast), haptics on/off, audio
  narration on/off, repeat count (1–9 rounds per session). Stored on the
  watch.

## Project layout

```
entry/src/main/config.json                  app manifest (FA model, deviceType: wearable)
entry/src/main/js/MainAbility/
  common/prayers.js                         built-in prayer library
  common/store.js                           settings + custom prayers (persistent)
  common/narrator.js                        pacing / haptics / audio narration engine
  pages/index/                              prayer list (home)
  pages/player/                             guided narration player
  pages/settings/                           settings
```

The app uses the HarmonyOS **JS FA model** (API 6 compatible, target 8),
which is what the Watch 3 series supports for third-party apps, with a
466×466 design size for the round display.

## Building

1. Install [DevEco Studio](https://developer.huawei.com/consumer/en/deveco-studio/)
   (3.x or later) with the HarmonyOS SDK (JS, API 6–8).
2. Open this repository as a project; let DevEco sync hvigor.
3. Configure app signing (File → Project Structure → Signing Configs —
   automatic signing with a Huawei developer account is easiest).
4. Build the HAP: `Build → Build Hap(s)`, or on the command line
   `hvigorw assembleHap`.

## Installing on the watch

1. On the watch: Settings → About → tap the version repeatedly to enable
   developer mode, then enable ADB/debugging.
2. Pair over Wi-Fi debugging from DevEco Studio (the watch and PC on the
   same network), select the device, and press **Run**.

## Adding your own prayers

Custom prayers are stored on the watch. From code, call
`addCustomPrayer(title, category, text)` in
`common/store.js` — `text` is split into narration lines on newlines or
punctuation. Built-in prayers can also be edited directly in
`common/prayers.js`; keep one breath-sized phrase per line, since each
line is one narration step.
