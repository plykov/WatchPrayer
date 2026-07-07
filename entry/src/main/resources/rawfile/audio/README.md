# Recorded narrations

Drop `.mp3`/`.wav` recordings of prayers here and reference them from a
prayer's `audio` field in
`entry/src/main/js/MainAbility/common/prayers.js`, e.g.

```js
{
  id: 'b:lords-prayer',
  title: "The Lord's Prayer",
  audio: 'lords-prayer.mp3',
  ...
}
```

When "Audio narration" is enabled in Settings and a prayer has a
recording, the player voices it while the on-screen guidance keeps pace.
Prayers without a recording are narrated silently (timed highlighting +
haptic cues), because the Huawei Watch 3 exposes no text-to-speech API
to third-party apps.
