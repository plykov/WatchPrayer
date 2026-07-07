import router from '@system.router';
import brightness from '@system.brightness';
import { findPrayer } from '../../common/prayers.js';
import { getSettings, getCustomPrayers } from '../../common/store.js';
import { createSession } from '../../common/narrator.js';

const PACE_LABELS = { slow: 'Slow pace', medium: 'Medium pace', fast: 'Fast pace' };

export default {
  data: {
    prayerId: '',
    title: '',
    lineCount: 0,
    paceLabel: '',
    phase: 'ready',       // 'ready' | 'playing' | 'done'
    paused: false,
    progressText: '',
    prevLine: '',
    currentLine: '',
    nextLine: ''
  },

  prayer: null,
  settings: null,
  session: null,

  onInit() {
    var self = this;
    getSettings(function (settings) {
      self.settings = settings;
      self.paceLabel = PACE_LABELS[settings.pace] || PACE_LABELS.medium;
      getCustomPrayers(function (custom) {
        var prayer = findPrayer(self.prayerId, custom);
        if (!prayer) {
          router.back();
          return;
        }
        self.prayer = prayer;
        self.title = prayer.title;
        self.lineCount = prayer.lines.length;
      });
    });
  },

  onHide() {
    this.teardown();
  },

  onDestroy() {
    this.teardown();
  },

  teardown() {
    if (this.session) {
      this.session.stop();
      this.session = null;
    }
    this.setKeepOn(false);
  },

  setKeepOn(keep) {
    try {
      brightness.setKeepScreenOn({ keepScreenOn: keep });
    } catch (e) { /* not critical */ }
  },

  begin() {
    var self = this;
    if (!this.prayer || !this.settings) {
      return;
    }
    this.teardown();
    this.setKeepOn(true);
    this.session = createSession({
      prayer: this.prayer,
      settings: this.settings,
      onLine: function (i, repeatIdx) {
        self.showLine(i, repeatIdx);
      },
      onFinish: function () {
        self.phase = 'done';
        self.paused = false;
        self.setKeepOn(false);
      }
    });
    this.phase = 'playing';
    this.paused = false;
    this.session.start();
  },

  showLine(i, repeatIdx) {
    var lines = this.prayer.lines;
    var repeats = this.settings.repeatCount || 1;
    var repeatSuffix = repeats > 1 ? '  ·  round ' + (repeatIdx + 1) + '/' + repeats : '';
    this.progressText = (i + 1) + ' / ' + lines.length + repeatSuffix;
    this.prevLine = i > 0 ? lines[i - 1] : '';
    this.currentLine = lines[i];
    this.nextLine = i + 1 < lines.length ? lines[i + 1] : '';
  },

  togglePause() {
    if (!this.session || this.phase !== 'playing') {
      return;
    }
    if (this.session.isPlaying()) {
      this.session.pause();
      this.paused = true;
    } else {
      this.session.resume();
      this.paused = false;
    }
  },

  onSwipe(e) {
    if (this.phase === 'playing' && this.session) {
      if (e.direction === 'up') {
        this.session.skip(1);
        return;
      }
      if (e.direction === 'down') {
        this.session.skip(-1);
        return;
      }
    }
    if (e.direction === 'right') {
      router.back();
    }
  },

  goBack() {
    router.back();
  }
};
