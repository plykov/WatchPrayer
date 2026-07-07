/**
 * Persistent storage for settings and custom prayers, backed by
 * @system.storage (available on wearable devices from API 6).
 *
 * All functions are callback-based because the underlying API is.
 */
import storage from '@system.storage';

const SETTINGS_KEY = 'wp.settings.v1';
const CUSTOM_KEY = 'wp.customPrayers.v1';

export const DEFAULT_SETTINGS = {
  pace: 'medium',       // 'slow' | 'medium' | 'fast'
  haptics: true,        // vibrate on each line advance
  audioNarration: true, // play recorded narration when a prayer has one
  repeatCount: 1        // times a prayer is narrated per session (1..9)
};

function parseOr(fallback, raw) {
  if (!raw) {
    return fallback;
  }
  try {
    var parsed = JSON.parse(raw);
    return parsed === null || typeof parsed !== 'object' ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
}

export function getSettings(callback) {
  storage.get({
    key: SETTINGS_KEY,
    success: function (raw) {
      var merged = Object.assign({}, DEFAULT_SETTINGS, parseOr({}, raw));
      callback(merged);
    },
    fail: function () {
      callback(Object.assign({}, DEFAULT_SETTINGS));
    }
  });
}

export function saveSettings(settings, callback) {
  storage.set({
    key: SETTINGS_KEY,
    value: JSON.stringify(settings),
    success: function () {
      if (callback) {
        callback(true);
      }
    },
    fail: function () {
      if (callback) {
        callback(false);
      }
    }
  });
}

/**
 * Custom prayers live alongside the built-in library. They use the same
 * shape ({id, title, category, lines}) with ids prefixed "c:".
 */
export function getCustomPrayers(callback) {
  storage.get({
    key: CUSTOM_KEY,
    success: function (raw) {
      var list = parseOr([], raw);
      callback(Array.isArray(list) ? list : []);
    },
    fail: function () {
      callback([]);
    }
  });
}

export function saveCustomPrayers(list, callback) {
  storage.set({
    key: CUSTOM_KEY,
    value: JSON.stringify(list || []),
    success: function () {
      if (callback) {
        callback(true);
      }
    },
    fail: function () {
      if (callback) {
        callback(false);
      }
    }
  });
}

/**
 * Add or replace a custom prayer. Splits `text` into narration lines on
 * newlines, or on sentence/clause boundaries when given a single block.
 */
export function addCustomPrayer(title, category, text, callback) {
  var lines = splitIntoLines(text);
  if (!title || lines.length === 0) {
    if (callback) {
      callback(false);
    }
    return;
  }
  getCustomPrayers(function (list) {
    var id = 'c:' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    var prayer = { id: id, title: title, category: category || 'My prayers', lines: lines };
    var next = list.filter(function (p) { return p.id !== id; });
    next.push(prayer);
    saveCustomPrayers(next, function (ok) {
      if (callback) {
        callback(ok, prayer);
      }
    });
  });
}

export function removeCustomPrayer(id, callback) {
  getCustomPrayers(function (list) {
    saveCustomPrayers(list.filter(function (p) { return p.id !== id; }), callback);
  });
}

export function splitIntoLines(text) {
  if (!text) {
    return [];
  }
  var parts;
  if (text.indexOf('\n') >= 0) {
    parts = text.split(/\n+/);
  } else {
    // Break after punctuation without lookbehind (not supported on
    // older wearable JS engines): mark the boundary, then split.
    parts = text.replace(/([.;:,!?])\s+/g, '$1\n').split('\n');
  }
  return parts.map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
}
