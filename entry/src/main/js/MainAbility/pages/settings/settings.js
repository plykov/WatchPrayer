import router from '@system.router';
import { getSettings, saveSettings, DEFAULT_SETTINGS } from '../../common/store.js';

const PACES = ['slow', 'medium', 'fast'];
const PACE_LABELS = { slow: 'Slow', medium: 'Medium', fast: 'Fast' };
const MAX_REPEAT = 9;

export default {
  data: {
    pace: DEFAULT_SETTINGS.pace,
    paceLabel: PACE_LABELS[DEFAULT_SETTINGS.pace],
    haptics: DEFAULT_SETTINGS.haptics,
    audioNarration: DEFAULT_SETTINGS.audioNarration,
    repeatCount: DEFAULT_SETTINGS.repeatCount
  },

  onInit() {
    var self = this;
    getSettings(function (s) {
      self.pace = s.pace;
      self.paceLabel = PACE_LABELS[s.pace] || PACE_LABELS.medium;
      self.haptics = s.haptics;
      self.audioNarration = s.audioNarration;
      self.repeatCount = s.repeatCount;
    });
  },

  persist() {
    saveSettings({
      pace: this.pace,
      haptics: this.haptics,
      audioNarration: this.audioNarration,
      repeatCount: this.repeatCount
    });
  },

  cyclePace() {
    var i = PACES.indexOf(this.pace);
    this.pace = PACES[(i + 1) % PACES.length];
    this.paceLabel = PACE_LABELS[this.pace];
    this.persist();
  },

  toggleHaptics() {
    this.haptics = !this.haptics;
    this.persist();
  },

  toggleAudio() {
    this.audioNarration = !this.audioNarration;
    this.persist();
  },

  cycleRepeat() {
    this.repeatCount = this.repeatCount >= MAX_REPEAT ? 1 : this.repeatCount + 1;
    this.persist();
  },

  onSwipe(e) {
    if (e.direction === 'right') {
      router.back();
    }
  }
};
