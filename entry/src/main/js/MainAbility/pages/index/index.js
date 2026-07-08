/**
 * Page glue: canvas lifecycle, game loop timer, and full-face touch input.
 * All gameplay lives in common/game.js.
 */
import { createGame, TICK_MS } from '../../common/game.js';
import { vibrate, loadHiScore, saveHiScore } from '../../common/device.js';

export default {
  data: {},

  onInit() {
    this.game = createGame({ vibrate, saveHiScore });
    loadHiScore((score) => {
      this.game.hiScore = score;
    });
  },

  onShow() {
    this.ctx = this.$refs.board.getContext('2d');
    this.stopLoop();
    this.timer = setInterval(() => {
      this.game.tickOnce();
      if (this.ctx) this.game.render(this.ctx);
    }, TICK_MS);
  },

  onHide() {
    this.stopLoop();
    // Auto-pause so nothing dies while the face is off.
    if (this.game && this.game.state === 'playing') this.game.state = 'paused';
  },

  onDestroy() {
    this.stopLoop();
  },

  stopLoop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },

  touchPoint(e) {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return null;
    const x = t.localX !== undefined ? t.localX : t.globalX;
    const y = t.localY !== undefined ? t.localY : t.globalY;
    return { x, y };
  },

  handleTouchStart(e) {
    const p = this.touchPoint(e);
    if (p) this.game.feedTouchStart(p.x, p.y);
  },

  handleTouchMove(e) {
    const p = this.touchPoint(e);
    if (p) this.game.feedTouchMove(p.x, p.y);
  },

  handleTouchEnd(e) {
    const p = this.touchPoint(e);
    if (p) this.game.feedTouchEnd(p.x, p.y);
    else this.game.feedTouchEnd();
  },
};
