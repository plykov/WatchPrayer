import router from '@system.router';
import { BUILT_IN_PRAYERS } from '../../common/prayers.js';
import { getCustomPrayers } from '../../common/store.js';

export default {
  data: {
    prayers: []
  },
  onShow() {
    var self = this;
    getCustomPrayers(function (custom) {
      self.prayers = BUILT_IN_PRAYERS.concat(custom);
    });
  },
  openPrayer(idx) {
    router.push({
      uri: 'pages/player/player',
      params: { prayerId: this.prayers[idx].id }
    });
  },
  openSettings() {
    router.push({ uri: 'pages/settings/settings' });
  }
};
