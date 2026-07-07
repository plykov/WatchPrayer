/**
 * Narration engine.
 *
 * Guides the devotee through a prayer one line at a time:
 *  - paces each line from its word count and the chosen reading speed,
 *  - fires a gentle vibration on every line advance (haptic guidance
 *    lets the devotee pray with eyes closed),
 *  - when a prayer ships with a recorded narration (rawfile/audio/*)
 *    and audio narration is enabled, plays it alongside the pacing.
 *
 * The Huawei Watch 3 has no on-device text-to-speech API exposed to
 * third-party JS apps, so spoken narration comes from bundled
 * recordings; without one the engine still narrates silently through
 * timed highlighting + haptics.
 */
import vibrator from '@system.vibrator';
// Resolved at runtime by the framework; undefined on devices without
// the multimedia kit, in which case the engine narrates silently.
import media from '@ohos.multimedia.media';

// Milliseconds per word for each pace, plus a fixed per-line breath.
const PACE_MS_PER_WORD = { slow: 620, medium: 460, fast: 330 };
const LINE_BREATH_MS = 700;
const MIN_LINE_MS = 1600;

export function lineDurationMs(line, pace) {
  var perWord = PACE_MS_PER_WORD[pace] || PACE_MS_PER_WORD.medium;
  var words = String(line).split(/\s+/).filter(function (w) { return w.length > 0; }).length;
  return Math.max(MIN_LINE_MS, words * perWord + LINE_BREATH_MS);
}

export function vibrateShort() {
  try {
    vibrator.vibrate({ mode: 'short' });
  } catch (e) { /* haptics unavailable; guidance stays visual */ }
}

export function vibrateLong() {
  try {
    vibrator.vibrate({ mode: 'long' });
  } catch (e) { /* haptics unavailable; guidance stays visual */ }
}

/**
 * Create a narration session for one prayer.
 *
 * opts: {
 *   prayer:   {title, lines, audio?},
 *   settings: {pace, haptics, audioNarration, repeatCount},
 *   onLine:   function(lineIndex, repeatIndex)  called as each line starts
 *   onFinish: function()                        called after the last repeat
 * }
 *
 * Returned session: start(), pause(), resume(), stop(),
 *                   skip(delta), isPlaying()
 */
export function createSession(opts) {
  var prayer = opts.prayer;
  var settings = opts.settings;
  var lines = prayer.lines || [];
  var timer = null;
  var lineIndex = 0;
  var repeatIndex = 0;
  var playing = false;
  var player = null;

  function startAudioIfAvailable() {
    if (!settings.audioNarration || !prayer.audio || !media || !media.createAudioPlayer) {
      return;
    }
    try {
      player = media.createAudioPlayer();
      player.on('error', function () { releaseAudio(); });
      player.on('dataLoad', function () { player.play(); });
      player.src = 'file://rawfile/audio/' + prayer.audio;
    } catch (e) {
      player = null;
    }
  }

  function releaseAudio() {
    if (player) {
      try {
        player.release();
      } catch (e) { /* already gone */ }
      player = null;
    }
  }

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function scheduleAdvance() {
    clearTimer();
    timer = setTimeout(advance, lineDurationMs(lines[lineIndex], settings.pace));
  }

  function announceLine() {
    if (settings.haptics) {
      vibrateShort();
    }
    if (opts.onLine) {
      opts.onLine(lineIndex, repeatIndex);
    }
    scheduleAdvance();
  }

  function advance() {
    if (!playing) {
      return;
    }
    if (lineIndex + 1 < lines.length) {
      lineIndex += 1;
      announceLine();
      return;
    }
    // End of one pass through the prayer.
    if (repeatIndex + 1 < (settings.repeatCount || 1)) {
      repeatIndex += 1;
      lineIndex = 0;
      if (settings.haptics) {
        vibrateLong();
      }
      announceLine();
      return;
    }
    playing = false;
    clearTimer();
    releaseAudio();
    if (settings.haptics) {
      vibrateLong();
    }
    if (opts.onFinish) {
      opts.onFinish();
    }
  }

  return {
    start: function () {
      if (playing || lines.length === 0) {
        return;
      }
      playing = true;
      lineIndex = 0;
      repeatIndex = 0;
      startAudioIfAvailable();
      announceLine();
    },
    pause: function () {
      if (!playing) {
        return;
      }
      playing = false;
      clearTimer();
      if (player) {
        try {
          player.pause();
        } catch (e) { /* ignore */ }
      }
    },
    resume: function () {
      if (playing || lines.length === 0) {
        return;
      }
      playing = true;
      if (player) {
        try {
          player.play();
        } catch (e) { /* ignore */ }
      }
      announceLine();
    },
    stop: function () {
      playing = false;
      clearTimer();
      releaseAudio();
    },
    skip: function (delta) {
      if (lines.length === 0) {
        return;
      }
      lineIndex = Math.min(lines.length - 1, Math.max(0, lineIndex + delta));
      if (opts.onLine) {
        opts.onLine(lineIndex, repeatIndex);
      }
      if (playing) {
        scheduleAdvance();
      }
    },
    isPlaying: function () {
      return playing;
    },
    currentLine: function () {
      return lineIndex;
    }
  };
}
