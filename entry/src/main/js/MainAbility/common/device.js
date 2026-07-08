/**
 * Thin guarded wrappers around @system.* device APIs so the game engine
 * stays testable off-device and the app survives missing capabilities.
 */
let vibrator = null;
let storage = null;
try { vibrator = require('@system.vibrator'); } catch (e) { /* not available */ }
try { storage = require('@system.storage'); } catch (e) { /* not available */ }

export function vibrate(mode) {
  if (!vibrator) return;
  try {
    vibrator.vibrate({ mode: mode === 'long' ? 'long' : 'short' });
  } catch (e) { /* best effort */ }
}

export function loadHiScore(cb) {
  if (!storage) { cb(0); return; }
  try {
    storage.get({
      key: 'hiscore',
      default: '0',
      success: function (value) { cb(parseInt(value, 10) || 0); },
      fail: function () { cb(0); },
    });
  } catch (e) { cb(0); }
}

export function saveHiScore(score) {
  if (!storage) return;
  try {
    storage.set({ key: 'hiscore', value: String(score) });
  } catch (e) { /* best effort */ }
}
