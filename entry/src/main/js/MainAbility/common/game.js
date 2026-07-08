/**
 * PAC-MAN engine for a 466x466 round watch face.
 * Pure logic + canvas rendering; no device APIs, so it is testable off-device.
 * Steering comes from relative finger movement anywhere on the screen
 * (see feedTouch* methods) — no on-screen buttons.
 */
import {
  MAZE, ROWS, COLS, DOOR, HOUSE, HOUSE_EXIT, PAC_SPAWN, TUNNEL_ROW,
  tileAt, pacWalkable, ghostWalkable, buildPellets,
} from './maze.js';

export const SCREEN = 466;
export const CS = 21;                      // cell size, board 315x315 fits the circle
export const OX = (SCREEN - COLS * CS) / 2;
export const OY = (SCREEN - ROWS * CS) / 2;
const BOARD_W = COLS * CS;

export const TICK_MS = 33;                 // ~30 fps
const FPS = 1000 / TICK_MS;

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPP = { left: 'right', right: 'left', up: 'down', down: 'up' };

// Speeds in px per tick (cell = 21px)
const PAC_SPD = 3.0;
const GHOST_SPD_BASE = 2.625;
const GHOST_SPD_MAX = 2.875;               // always a touch slower than Pac-Man
const FRIGHT_SPD = 1.75;
const EYES_SPD = 5.25;

const READY_TICKS = Math.round(1.8 * FPS);
const DYING_TICKS = Math.round(1.6 * FPS);
const FLASH_TICKS = Math.round(1.8 * FPS);
const SCATTER_TICKS = Math.round(7 * FPS);
const CHASE_TICKS = Math.round(20 * FPS);
const RELEASE_TICKS = [0, Math.round(2 * FPS), Math.round(5 * FPS), Math.round(8 * FPS)];
const HOUSE_REENTRY_TICKS = Math.round(1.2 * FPS);
const EXTRA_LIFE_SCORE = 10000;

// Finger-movement steering: how far the finger must travel to issue a turn.
const SWIPE_PX = 22;
const TAP_PX = 14;

const GHOST_DEFS = [
  { name: 'blinky', color: '#ff0000', scatter: { r: 1, c: 13 } },
  { name: 'pinky', color: '#ffb8ff', scatter: { r: 1, c: 1 } },
  { name: 'inky', color: '#00ffff', scatter: { r: 13, c: 13 } },
  { name: 'clyde', color: '#ffb852', scatter: { r: 13, c: 1 } },
];

const WALL_COLOR = '#2233dd';
const WALL_FLASH = '#cfd8ff';
const PELLET_COLOR = '#ffc4a3';
const PAC_COLOR = '#ffe200';
const FRIGHT_BODY = '#2121de';

function centerX(c) { return OX + (c + 0.5) * CS; }
function centerY(r) { return OY + (r + 0.5) * CS; }
function wrapCol(c) { return ((c % COLS) + COLS) % COLS; }

export function createGame(hooks) {
  hooks = hooks || {};
  const vibrate = hooks.vibrate || function () {};
  const saveHiScore = hooks.saveHiScore || function () {};

  const g = {
    state: 'start',      // start | ready | playing | paused | dying | levelflash | gameover
    score: 0,
    hiScore: 0,
    lives: 3,
    level: 1,
    ticks: 0,
    stateTicks: 0,
    pellets: null,
    pelletsLeft: 0,
    pac: null,
    ghosts: [],
    roundTicks: 0,       // playing time since the last actor reset
    desired: null,       // direction the finger asked for
    // scatter/chase wave
    wave: 'scatter',
    waveTicks: 0,
    frightTicks: 0,
    ghostChain: 0,
    extraLifeGiven: false,
    // popup score shown where a ghost was eaten
    popup: null,
    // touch tracking
    _touch: null,
  };

  function ghostSpeed() {
    return Math.min(GHOST_SPD_BASE + 0.125 * (g.level - 1), GHOST_SPD_MAX);
  }
  function frightDuration() {
    return Math.max(Math.round((6 - (g.level - 1)) * FPS), Math.round(2 * FPS));
  }

  function makePac() {
    return {
      at: { r: PAC_SPAWN.r, c: PAC_SPAWN.c },
      target: { r: PAC_SPAWN.r, c: PAC_SPAWN.c - 1 },
      x: centerX(PAC_SPAWN.c),
      y: centerY(PAC_SPAWN.r),
      dir: 'left',
      moving: true,
      mouth: 0,
    };
  }

  function makeGhosts() {
    return GHOST_DEFS.map(function (def, i) {
      return {
        name: def.name,
        color: def.color,
        scatter: def.scatter,
        state: 'home',   // home | exit | roam | eyes | enter
        fright: false,
        at: { r: HOUSE.r, c: HOUSE.c },
        target: { r: HOUSE.r, c: HOUSE.c },
        x: centerX(HOUSE.c),
        y: centerY(HOUSE.r),
        dir: 'up',
        releaseAt: RELEASE_TICKS[i],
        homeTicks: 0,
        bob: i * 8,
        homeOffset: [0, -9, 0, 9][i],
      };
    });
  }

  function resetActors() {
    g.pac = makePac();
    g.ghosts = makeGhosts();
    g.roundTicks = 0;
    g.desired = null;
    g.wave = 'scatter';
    g.waveTicks = 0;
    g.frightTicks = 0;
    g.ghostChain = 0;
    g.popup = null;
  }

  function startLevel(fresh) {
    if (fresh) {
      const p = buildPellets();
      g.pellets = p.grid;
      g.pelletsLeft = p.total;
    }
    resetActors();
    g.state = 'ready';
    g.stateTicks = 0;
  }

  // Show the full pellet field behind the title screen before the first game.
  (function initPellets() {
    const p = buildPellets();
    g.pellets = p.grid;
    g.pelletsLeft = p.total;
  })();

  g.newGame = function () {
    g.score = 0;
    g.lives = 3;
    g.level = 1;
    g.extraLifeGiven = false;
    startLevel(true);
  };

  // ---------------------------------------------------------------- input

  // Feed raw touch points; the game turns finger movement into direction
  // changes so the whole clock face is the controller.
  g.feedTouchStart = function (x, y) {
    g._touch = { sx: x, sy: y, bx: x, by: y, moved: 0 };
  };

  g.feedTouchMove = function (x, y) {
    const t = g._touch;
    if (!t) return;
    t.moved += Math.abs(x - t.bx) + Math.abs(y - t.by);
    const dx = x - t.bx;
    const dy = y - t.by;
    if (Math.abs(dx) >= SWIPE_PX || Math.abs(dy) >= SWIPE_PX) {
      if (Math.abs(dx) > Math.abs(dy)) setDesired(dx > 0 ? 'right' : 'left');
      else setDesired(dy > 0 ? 'down' : 'up');
      // Re-anchor so a continued drag can issue further turns.
      t.bx = x;
      t.by = y;
    }
  };

  g.feedTouchEnd = function (x, y) {
    const t = g._touch;
    g._touch = null;
    if (!t) return;
    if (x === undefined || x === null) { x = t.bx; y = t.by; }
    const total = t.moved + Math.abs(x - t.bx) + Math.abs(y - t.by);
    if (total < TAP_PX) g.tap();
  };

  function setDesired(name) {
    g.desired = name;
    if (g.state !== 'playing') return;
    const pac = g.pac;
    // Instant about-face between tile centers.
    if (pac.moving && name === OPP[pac.dir]) {
      const d = DIRS[pac.dir];
      const from = { r: pac.target.r - d.y, c: pac.target.c - d.x };
      pac.target = from;
      pac.dir = name;
      g.desired = null;
    }
  }

  g.tap = function () {
    if (g.state === 'start' || g.state === 'gameover') {
      g.newGame();
    } else if (g.state === 'playing') {
      g.state = 'paused';
    } else if (g.state === 'paused') {
      g.state = 'playing';
    }
  };

  // ------------------------------------------------------------- movement

  function arrived(e) {
    const d = DIRS[e.dir];
    const tx = centerX(e.target.c);
    const ty = centerY(e.target.r);
    if (d.x === 1) return e.x >= tx;
    if (d.x === -1) return e.x <= tx;
    if (d.y === 1) return e.y >= ty;
    return e.y <= ty;
  }

  function snapTo(e) {
    // Normalize tunnel wrap when the target lies past the board edge.
    if (e.target.c < 0) { e.target.c += COLS; e.x = centerX(e.target.c); }
    else if (e.target.c >= COLS) { e.target.c -= COLS; e.x = centerX(e.target.c); }
    else e.x = centerX(e.target.c);
    e.y = centerY(e.target.r);
    e.at = { r: e.target.r, c: e.target.c };
  }

  function advance(e, spd) {
    const d = DIRS[e.dir];
    e.x += d.x * spd;
    e.y += d.y * spd;
  }

  function stepPac() {
    const pac = g.pac;
    if (!pac.moving) {
      // Standing on a center; start moving as soon as a valid turn arrives.
      if (g.desired) {
        const d = DIRS[g.desired];
        if (pacWalkable(pac.at.r + d.y, pac.at.c + d.x)) {
          pac.dir = g.desired;
          pac.target = { r: pac.at.r + d.y, c: pac.at.c + d.x };
          pac.moving = true;
          g.desired = null;
        }
      }
      return;
    }
    advance(pac, PAC_SPD);
    pac.mouth += 0.28;
    if (!arrived(pac)) return;
    snapTo(pac);
    eatAt(pac.at.r, pac.at.c);
    // Turn if the finger asked for a valid direction, else keep going.
    let next = null;
    if (g.desired) {
      const d = DIRS[g.desired];
      if (pacWalkable(pac.at.r + d.y, pac.at.c + d.x)) {
        next = g.desired;
        g.desired = null;
      }
    }
    if (!next) {
      const d = DIRS[pac.dir];
      if (pacWalkable(pac.at.r + d.y, pac.at.c + d.x)) next = pac.dir;
    }
    if (next) {
      const d = DIRS[next];
      pac.dir = next;
      pac.target = { r: pac.at.r + d.y, c: pac.at.c + d.x };
    } else {
      pac.moving = false;
    }
  }

  function eatAt(r, c) {
    const kind = g.pellets[r][c];
    if (!kind) return;
    g.pellets[r][c] = 0;
    g.pelletsLeft--;
    if (kind === 1) {
      addScore(10);
    } else {
      addScore(50);
      startFright();
      vibrate('short');
    }
    if (g.pelletsLeft <= 0) {
      g.state = 'levelflash';
      g.stateTicks = 0;
      vibrate('long');
    }
  }

  function addScore(n) {
    g.score += n;
    if (!g.extraLifeGiven && g.score >= EXTRA_LIFE_SCORE) {
      g.extraLifeGiven = true;
      g.lives++;
      vibrate('short');
    }
    if (g.score > g.hiScore) g.hiScore = g.score;
  }

  function startFright() {
    g.frightTicks = frightDuration();
    g.ghostChain = 0;
    g.ghosts.forEach(function (gh) {
      if (gh.state === 'roam') {
        gh.fright = true;
        reverseGhost(gh);
      } else if (gh.state === 'home' || gh.state === 'exit') {
        gh.fright = true;
      }
    });
  }

  function reverseGhost(gh) {
    const d = DIRS[gh.dir];
    const from = { r: gh.target.r - d.y, c: gh.target.c - d.x };
    gh.target = from;
    gh.dir = OPP[gh.dir];
  }

  function chaseTarget(gh) {
    const pac = g.pac;
    const pd = DIRS[pac.dir];
    switch (gh.name) {
      case 'blinky':
        return { r: pac.at.r, c: pac.at.c };
      case 'pinky':
        return { r: pac.at.r + pd.y * 3, c: pac.at.c + pd.x * 3 };
      case 'inky': {
        const blinky = g.ghosts[0];
        const ar = pac.at.r + pd.y * 2;
        const ac = pac.at.c + pd.x * 2;
        return { r: ar + (ar - blinky.at.r), c: ac + (ac - blinky.at.c) };
      }
      default: { // clyde: chase far, shy near
        const dr = gh.at.r - pac.at.r;
        const dc = gh.at.c - pac.at.c;
        if (dr * dr + dc * dc > 16) return { r: pac.at.r, c: pac.at.c };
        return gh.scatter;
      }
    }
  }

  function chooseGhostDir(gh) {
    const target = gh.state === 'eyes' ? HOUSE_EXIT
      : gh.fright ? null
        : g.wave === 'scatter' ? gh.scatter
          : chaseTarget(gh);
    const options = [];
    for (const name in DIRS) {
      if (name === OPP[gh.dir]) continue;
      const d = DIRS[name];
      if (ghostWalkable(gh.at.r + d.y, gh.at.c + d.x)) options.push(name);
    }
    if (options.length === 0) options.push(OPP[gh.dir]);
    let pick;
    if (!target) {
      pick = options[Math.floor(Math.random() * options.length)];
    } else {
      let best = Infinity;
      pick = options[0];
      options.forEach(function (name) {
        const d = DIRS[name];
        const nr = gh.at.r + d.y;
        const nc = gh.at.c + d.x;
        const dist = (nr - target.r) * (nr - target.r) + (nc - target.c) * (nc - target.c);
        if (dist < best) { best = dist; pick = name; }
      });
    }
    gh.dir = pick;
    const d = DIRS[pick];
    gh.target = { r: gh.at.r + d.y, c: gh.at.c + d.x };
  }

  function stepGhost(gh) {
    if (gh.state === 'home') {
      gh.bob++;
      gh.x = centerX(HOUSE.c) + gh.homeOffset;
      gh.y = centerY(HOUSE.r) + Math.sin(gh.bob * 0.2) * 3;
      if (g.roundTicks >= gh.releaseAt && gh.homeTicks <= 0) {
        gh.state = 'exit';
      } else if (gh.homeTicks > 0) {
        gh.homeTicks--;
        if (gh.homeTicks <= 0) gh.state = 'exit';
      }
      return;
    }
    if (gh.state === 'exit') {
      // Slide straight up through the door to the corridor above.
      gh.y -= FRIGHT_SPD;
      gh.x = centerX(HOUSE.c);
      if (gh.y <= centerY(HOUSE_EXIT.r)) {
        gh.y = centerY(HOUSE_EXIT.r);
        gh.at = { r: HOUSE_EXIT.r, c: HOUSE_EXIT.c };
        gh.state = 'roam';
        gh.dir = Math.random() < 0.5 ? 'left' : 'right';
        chooseGhostDir(gh);
      }
      return;
    }
    if (gh.state === 'enter') {
      gh.y += EYES_SPD;
      gh.x = centerX(HOUSE.c);
      if (gh.y >= centerY(HOUSE.r)) {
        gh.y = centerY(HOUSE.r);
        gh.at = { r: HOUSE.r, c: HOUSE.c };
        gh.state = 'home';
        gh.homeTicks = HOUSE_REENTRY_TICKS;
        gh.fright = false;
      }
      return;
    }
    // roam / eyes: tile-to-tile movement
    const spd = gh.state === 'eyes' ? EYES_SPD : gh.fright ? FRIGHT_SPD : ghostSpeed();
    advance(gh, spd);
    if (!arrived(gh)) return;
    snapTo(gh);
    if (gh.state === 'eyes' && gh.at.r === HOUSE_EXIT.r && gh.at.c === HOUSE_EXIT.c) {
      gh.state = 'enter';
      return;
    }
    chooseGhostDir(gh);
  }

  function collide() {
    const pac = g.pac;
    for (let i = 0; i < g.ghosts.length; i++) {
      const gh = g.ghosts[i];
      if (gh.state !== 'roam') continue;
      const dx = gh.x - pac.x;
      const dy = gh.y - pac.y;
      if (dx * dx + dy * dy > 144) continue; // 12px radius
      if (gh.fright) {
        gh.fright = false;
        gh.state = 'eyes';
        const pts = 200 << g.ghostChain;
        g.ghostChain = Math.min(g.ghostChain + 1, 3);
        addScore(pts);
        g.popup = { x: gh.x, y: gh.y, text: String(pts), ticks: Math.round(FPS) };
        vibrate('short');
      } else {
        g.state = 'dying';
        g.stateTicks = 0;
        vibrate('long');
        return;
      }
    }
  }

  // ----------------------------------------------------------------- tick

  g.tickOnce = function () {
    g.ticks++;
    g.stateTicks++;
    if (g.popup && --g.popup.ticks <= 0) g.popup = null;

    switch (g.state) {
      case 'ready':
        if (g.stateTicks >= READY_TICKS) {
          g.state = 'playing';
          g.stateTicks = 0;
        }
        break;
      case 'playing': {
        g.roundTicks++;
        if (g.frightTicks > 0) {
          g.frightTicks--;
          if (g.frightTicks === 0) {
            g.ghosts.forEach(function (gh) { gh.fright = false; });
          }
        } else {
          g.waveTicks++;
          const limit = g.wave === 'scatter' ? SCATTER_TICKS : CHASE_TICKS;
          if (g.waveTicks >= limit) {
            g.wave = g.wave === 'scatter' ? 'chase' : 'scatter';
            g.waveTicks = 0;
            g.ghosts.forEach(function (gh) {
              if (gh.state === 'roam') reverseGhost(gh);
            });
          }
        }
        stepPac();
        if (g.state !== 'playing') break; // level cleared inside stepPac
        g.ghosts.forEach(stepGhost);
        collide();
        break;
      }
      case 'dying':
        if (g.stateTicks >= DYING_TICKS) {
          g.lives--;
          if (g.lives <= 0) {
            g.state = 'gameover';
            g.stateTicks = 0;
            saveHiScore(g.hiScore);
          } else {
            resetActors();
            g.state = 'ready';
            g.stateTicks = 0;
          }
        }
        break;
      case 'levelflash':
        if (g.stateTicks >= FLASH_TICKS) {
          g.level++;
          startLevel(true);
        }
        break;
      default:
        break;
    }
  };

  // --------------------------------------------------------------- render

  function drawWalls(ctx, flashOn) {
    ctx.strokeStyle = flashOn ? WALL_FLASH : WALL_COLOR;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE[r][c] !== '#') continue;
        const x = centerX(c);
        const y = centerY(r);
        let linked = false;
        // Draw each wall link once (to the right and downward neighbours).
        if (c + 1 < COLS && MAZE[r][c + 1] === '#') {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(centerX(c + 1), y);
          ctx.stroke();
          linked = true;
        }
        if (r + 1 < ROWS && MAZE[r + 1][c] === '#') {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, centerY(r + 1));
          ctx.stroke();
          linked = true;
        }
        if (c > 0 && MAZE[r][c - 1] === '#') linked = true;
        if (r > 0 && MAZE[r - 1][c] === '#') linked = true;
        if (!linked) {
          // Free-standing pillar: hollow ring so it doesn't read as a pellet.
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(x, y, 5.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.lineWidth = 7;
        }
      }
    }
    // Ghost-house door
    ctx.strokeStyle = '#ffb8de';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(centerX(DOOR.c) - 8, centerY(DOOR.r));
    ctx.lineTo(centerX(DOOR.c) + 8, centerY(DOOR.r));
    ctx.stroke();
  }

  function drawPellets(ctx) {
    ctx.fillStyle = PELLET_COLOR;
    const blinkOn = Math.floor(g.ticks / 8) % 2 === 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const kind = g.pellets[r][c];
        if (!kind) continue;
        if (kind === 2 && !blinkOn) continue;
        ctx.beginPath();
        ctx.arc(centerX(c), centerY(r), kind === 2 ? 6 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

  function drawPacAt(ctx, x, y, r, dir, mouthOpen) {
    ctx.fillStyle = PAC_COLOR;
    ctx.beginPath();
    const base = DIR_ANGLE[dir] || 0;
    ctx.arc(x, y, r, base + mouthOpen, base + Math.PI * 2 - mouthOpen);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawPac(ctx) {
    const pac = g.pac;
    if (g.state === 'dying') {
      // Mouth opens all the way around until Pac-Man vanishes.
      const t = Math.min(g.stateTicks / DYING_TICKS, 1);
      const open = 0.25 + t * (Math.PI - 0.25);
      if (t < 0.98) drawPacAt(ctx, pac.x, pac.y, 9.5, 'up', open);
      return;
    }
    const open = pac.moving ? Math.abs(Math.sin(pac.mouth)) * 0.85 + 0.05 : 0.25;
    drawPacAt(ctx, pac.x, pac.y, 9.5, pac.dir, open);
    // Wrapped twin while crossing the tunnel edge
    if (pac.x < OX + CS) drawPacAt(ctx, pac.x + BOARD_W, pac.y, 9.5, pac.dir, open);
    if (pac.x > OX + BOARD_W - CS) drawPacAt(ctx, pac.x - BOARD_W, pac.y, 9.5, pac.dir, open);
  }

  function drawGhostAt(ctx, gh, x, y) {
    const r = 9;
    const eyesOnly = gh.state === 'eyes';
    const blink = gh.fright && g.frightTicks < FPS * 2 && Math.floor(g.ticks / 6) % 2 === 0;
    if (!eyesOnly) {
      ctx.fillStyle = gh.fright ? (blink ? '#f0f0f0' : FRIGHT_BODY) : gh.color;
      ctx.beginPath();
      ctx.arc(x, y - 1, r, Math.PI, 0);
      ctx.lineTo(x + r, y + r - 3);
      // three-scallop skirt
      for (let i = 2; i >= 0; i--) {
        const sx = x - r + (i * 2 + 1) * (r / 3);
        ctx.arc(sx, y + r - 3, r / 3, 0, Math.PI);
      }
      ctx.closePath();
      ctx.fill();
    }
    // eyes
    const d = DIRS[gh.dir] || DIRS.left;
    if (gh.fright && !eyesOnly) {
      ctx.fillStyle = blink ? '#d03030' : '#f0c9a0';
      ctx.beginPath(); ctx.arc(x - 3.5, y - 2, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 3.5, y - 2, 1.8, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - 3.5 + d.x, y - 2 + d.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 3.5 + d.x, y - 2 + d.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2233dd';
      ctx.beginPath(); ctx.arc(x - 3.5 + d.x * 2, y - 2 + d.y * 2, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 3.5 + d.x * 2, y - 2 + d.y * 2, 1.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawGhosts(ctx) {
    g.ghosts.forEach(function (gh) {
      drawGhostAt(ctx, gh, gh.x, gh.y);
      if (gh.x < OX + CS) drawGhostAt(ctx, gh, gh.x + BOARD_W, gh.y);
      if (gh.x > OX + BOARD_W - CS) drawGhostAt(ctx, gh, gh.x - BOARD_W, gh.y);
    });
  }

  function drawHud(ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '22px sans-serif';
    ctx.fillText(String(g.score), SCREEN / 2, 44);
    ctx.fillStyle = '#8a8fa8';
    ctx.font = '14px sans-serif';
    ctx.fillText('L' + g.level + '  ·  HI ' + g.hiScore, SCREEN / 2, 64);
    // lives as little pac icons at the bottom of the circle
    const n = Math.max(g.lives - 1, 0);
    const startX = SCREEN / 2 - (n - 1) * 11;
    for (let i = 0; i < n; i++) {
      drawPacAt(ctx, startX + i * 22, 432, 7, 'right', 0.3);
    }
  }

  function drawCenterText(ctx, text, color, y, size) {
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + (size || 26) + 'px sans-serif';
    ctx.fillText(text, SCREEN / 2, y);
  }

  function drawOverlayBackdrop(ctx, top, height) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(OX, top, BOARD_W, height);
  }

  g.render = function (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, SCREEN, SCREEN);

    const flashOn = g.state === 'levelflash' && Math.floor(g.stateTicks / 7) % 2 === 0;
    drawWalls(ctx, flashOn);
    if (g.state !== 'levelflash') drawPellets(ctx);

    if (g.state === 'start') {
      drawOverlayBackdrop(ctx, 168, 126);
      drawCenterText(ctx, 'PAC-MAN', PAC_COLOR, 210, 40);
      drawCenterText(ctx, 'Tap to start', '#ffffff', 250, 20);
      drawCenterText(ctx, 'Swipe anywhere to steer', '#8a8fa8', 278, 15);
      drawHud(ctx);
      return;
    }

    if (g.state !== 'levelflash') {
      drawPac(ctx);
      if (g.state !== 'dying') drawGhosts(ctx);
    }
    if (g.popup) {
      ctx.fillStyle = '#00e5ff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(g.popup.text, g.popup.x, g.popup.y - 12);
    }
    drawHud(ctx);

    const oy = centerY(9);
    if (g.state === 'ready') {
      drawCenterText(ctx, 'READY!', PAC_COLOR, oy + 7, 24);
    } else if (g.state === 'paused') {
      drawOverlayBackdrop(ctx, oy - 22, 66);
      drawCenterText(ctx, 'PAUSED', '#ffffff', oy + 7, 24);
      drawCenterText(ctx, 'Tap to resume', '#8a8fa8', oy + 32, 14);
    } else if (g.state === 'gameover') {
      drawOverlayBackdrop(ctx, oy - 22, 66);
      drawCenterText(ctx, 'GAME OVER', '#ff3b30', oy + 7, 26);
      drawCenterText(ctx, 'Tap to play again', '#8a8fa8', oy + 32, 14);
    }
  };

  return g;
}
