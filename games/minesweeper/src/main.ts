import './styles.css';
import { FLAG, HIDDEN, MODES, Minesweeper, OPEN, mulberry32, type Mode, type Opened } from './game/minesweeper';
import { parseSaved, recordStart, recordWin, type Saved } from './game/stats';
import { createStore } from './platform/storage';
import { setSoundEnabled, sfx, unlockAudio } from './audio/sound';
import { Renderer, type FaceId, type View } from './render/renderer';

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>('game');
const wrap = el('wrap');
const statusbar = el('statusbar');
const msgEl = el('msg');
const live = el('live');
const flagBtn = el<HTMLButtonElement>('flagMode');
const soundBtn = el<HTMLButtonElement>('sound');
const bestBtn = el<HTMLButtonElement>('best');
const dialog = el<HTMLDialogElement>('bestDialog');
const bestBody = el('bestBody');
const modeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];

// ---- saved settings and best times ------------------------------------------------------------
const store = createStore();
const saved: Saved = parseSaved(store.read(), MODES.map((m) => m.id));
const save = () => store.write(JSON.stringify(saved));
setSoundEnabled(saved.sound);

// ---- game state --------------------------------------------------------------------------------
// ?seed=123 makes every game repeatable, which is handy for testing.
const seedParam = new URLSearchParams(location.search).get('seed');
let gameCounter = 0;
const makeRng = (): (() => number) => (seedParam !== null && /^\d+$/.test(seedParam) ? mulberry32(Number(seedParam) + gameCounter++) : Math.random);

const renderer = new Renderer(canvas);
let mode: Mode = MODES.find((m) => m.id === saved.mode) ?? MODES[0];
let game = new Minesweeper(mode, makeRng());
let revealAt = new Float64Array(game.size);
let layoutKey = '';
let flagMode = false;
let message = '';
let cursor = 0;
let keyboard = false;

const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- timer -------------------------------------------------------------------------------------
let timerRunning = false;
let timerStart = 0;
let timerAcc = 0;
const elapsedMs = (): number => timerAcc + (timerRunning ? performance.now() - timerStart : 0);
/** As in the original game the clock reads 1 as soon as the first cell is opened. */
const seconds = (): number => (game.status === 'ready' ? 0 : Math.min(999, Math.floor(elapsedMs() / 1000) + 1));
function startTimer(): void {
  timerAcc = 0;
  timerStart = performance.now();
  timerRunning = true;
}
function freezeTimer(): void {
  timerAcc = elapsedMs();
  timerRunning = false;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && timerRunning) freezeTimer();
  else if (!document.hidden && game.status === 'playing' && !timerRunning) {
    timerStart = performance.now();
    timerRunning = true;
  }
});
window.setInterval(() => {
  if (game.status === 'playing') invalidate();
}, 250);

// ---- drawing -----------------------------------------------------------------------------------
let raf = 0;
function invalidate(): void {
  if (!raf) raf = requestAnimationFrame(frame);
}
function frame(): void {
  raf = 0;
  if (renderer.draw(view(performance.now()))) invalidate();
}

function faceId(): FaceId {
  if (game.status === 'lost') return 'dead';
  if (game.status === 'won') return 'cool';
  if (press && press.target === 'cell' && press.cell >= 0 && game.active && !press.flaggedOnDown && !press.long) return 'ooh';
  return 'smile';
}

function pressedCells(): number[] {
  const p = press;
  if (!p || p.target !== 'cell' || p.cell < 0 || !game.active || p.long) return [];
  const base = p.chord ? [p.cell, ...game.neighbors(p.cell)] : (p.left || p.kind === 'touch') && !p.flaggedOnDown ? [p.cell] : [];
  return base.filter((i) => game.state[i] === HIDDEN);
}

function view(now: number): View {
  return {
    game,
    now,
    revealAt,
    pressed: pressedCells(),
    face: faceId(),
    faceDown: faceDown,
    mines: game.minesLeft,
    seconds: seconds(),
    cursor: keyboard ? cursor : -1,
  };
}

function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  // On wide screens the options sit beside the window, so only the board and its status line take height.
  const wide = matchMedia('(min-width: 900px)').matches;
  const availW = document.documentElement.clientWidth - 24 - (wide ? 244 : 0);
  const availH = wide ? window.innerHeight - 80 : window.innerHeight - 200;
  const css = renderer.fit(availW, Math.max(160, availH), dpr);
  document.documentElement.style.setProperty('--px', `${css}px`);
  statusbar.style.width = canvas.style.width;
  invalidate();
}
window.addEventListener('resize', fit);

// ---- status text and announcements -------------------------------------------------------------
function announce(text: string): void {
  live.textContent = '';
  window.setTimeout(() => (live.textContent = text), 30);
}

function updateStatus(): void {
  msgEl.textContent = message || `${mode.label} / ${mode.cols}x${mode.rows} / ${mode.mines} mines`;
}

function describeCell(i: number): string {
  const s = game.state[i];
  const what = s === FLAG ? 'flagged' : s === HIDDEN ? 'hidden' : game.mine[i] ? 'mine' : game.adj[i] === 0 ? 'empty' : `${game.adj[i]} adjacent mines`;
  return `Row ${Math.floor(i / game.cols) + 1}, column ${(i % game.cols) + 1}, ${what}`;
}

// ---- moves -------------------------------------------------------------------------------------
function flagAt(i: number): void {
  const r = game.toggleFlag(i);
  if (!r) return;
  sfx(r);
  invalidate();
}

function openAt(i: number): void {
  const wasReady = game.status === 'ready';
  const r = game.open(i);
  if (r) afterMove(r, wasReady);
}

function chordAt(i: number): void {
  const r = game.chord(i);
  if (r) afterMove(r, false);
}

function afterMove(r: Opened, wasReady: boolean): void {
  const now = performance.now();
  if (wasReady) {
    startTimer();
    saved.stats[mode.id] = recordStart(saved.stats[mode.id]);
    save();
  }
  // Opened areas ripple outwards instead of appearing at once.
  if (!reducedMotion()) r.cells.forEach((c, k) => (revealAt[c] = now + Math.min(r.depth[k] * 22, 480)));
  if (game.status === 'lost') lose(now);
  else if (game.status === 'won') win();
  else sfx(r.cells.length > 1 ? 'cascade' : 'reveal');
  invalidate();
}

function lose(now: number): void {
  freezeTimer();
  const ex = game.exploded;
  const dist = (i: number) => Math.hypot((i % game.cols) - (ex % game.cols), Math.floor(i / game.cols) - Math.floor(ex / game.cols));
  const mines: number[] = [];
  for (let i = 0; i < game.size; i++) if (game.mine[i] && game.state[i] === HIDDEN) mines.push(i);
  mines.sort((a, b) => dist(a) - dist(b));
  const animate = !reducedMotion();
  const step = Math.min(45, 1100 / Math.max(1, mines.length));
  mines.forEach((m, k) => (revealAt[m] = animate ? now + 260 + k * step : now));
  const end = animate ? now + 260 + mines.length * step : now;
  for (let i = 0; i < game.size; i++) if (game.state[i] === FLAG && !game.mine[i]) revealAt[i] = end;
  message = 'BOOM! Click the face to try again';
  sfx('boom');
  if (animate) {
    wrap.classList.remove('shake');
    void wrap.offsetWidth;
    wrap.classList.add('shake');
  }
  updateStatus();
  announce('Boom. You hit a mine. Press N for a new game.');
}

function win(): void {
  freezeTimer();
  const secs = seconds();
  const r = recordWin(saved.stats[mode.id], secs);
  saved.stats[mode.id] = r.stats;
  save();
  message = r.newBest ? `NEW BEST! ${secs} sec` : `Cleared in ${secs} sec`;
  sfx('win');
  updateStatus();
  announce(r.newBest ? `You win. New best time, ${secs} seconds.` : `You win in ${secs} seconds.`);
}

/** Tap and long press on touch screens. The flag button swaps what each one does. */
function tapAt(i: number, touch: boolean): void {
  if (game.state[i] === OPEN) {
    if (touch) chordAt(i);
  } else if (flagMode) flagAt(i);
  else openAt(i);
}

function holdAt(i: number): void {
  if (game.state[i] === OPEN) chordAt(i);
  else if (flagMode) openAt(i);
  else flagAt(i);
}

// ---- pointer input -----------------------------------------------------------------------------
interface Press {
  id: number;
  kind: 'mouse' | 'touch';
  target: 'face' | 'cell';
  cell: number;
  buttons: number;
  left: boolean;
  chord: boolean;
  flaggedOnDown: boolean;
  /** A chord already happened for this press. */
  done: boolean;
  /** The touch was held long enough to count as a flag. */
  long: boolean;
  timer: number;
}
let press: Press | null = null;
let faceDown = false;

function endPress(): void {
  if (press) {
    window.clearTimeout(press.timer);
    try {
      canvas.releasePointerCapture(press.id);
    } catch {
      /* the pointer is already gone */
    }
  }
  press = null;
  faceDown = false;
  invalidate();
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (press || (e.pointerType === 'mouse' && e.button > 2)) return;
  e.preventDefault();
  keyboard = false;
  unlockAudio();
  canvas.focus({ preventScroll: true });
  const pt = renderer.toLogical(e.clientX, e.clientY);
  const kind = e.pointerType === 'mouse' ? 'mouse' : 'touch';
  const base = { id: e.pointerId, kind, buttons: e.buttons, left: false, chord: false, flaggedOnDown: false, done: false, long: false, timer: 0 } as const;

  if (renderer.hitFace(pt.x, pt.y)) {
    if (kind === 'mouse' && e.button !== 0) return;
    press = { ...base, target: 'face', cell: -1 };
    faceDown = true;
    canvas.setPointerCapture(e.pointerId);
    invalidate();
    return;
  }
  const cell = renderer.cellAt(pt.x, pt.y);
  if (cell < 0) return;
  const p: Press = { ...base, target: 'cell', cell };
  press = p;
  canvas.setPointerCapture(e.pointerId);
  if (kind === 'mouse') {
    if (e.buttons === 2) {
      p.flaggedOnDown = true;
      flagAt(cell);
    } else if (e.buttons === 1) p.left = true;
    else p.chord = true; // middle button, or several at once
  } else {
    p.timer = window.setTimeout(() => {
      if (press !== p || p.cell < 0) return;
      p.long = true;
      navigator.vibrate?.(12);
      holdAt(p.cell);
      invalidate();
    }, 380);
  }
  invalidate();
});

canvas.addEventListener('pointermove', (e) => {
  const p = press;
  if (!p || e.pointerId !== p.id) return;
  const pt = renderer.toLogical(e.clientX, e.clientY);
  if (p.target === 'face') {
    const over = renderer.hitFace(pt.x, pt.y);
    if (over !== faceDown) {
      faceDown = over;
      invalidate();
    }
    return;
  }
  const cell = renderer.cellAt(pt.x, pt.y);
  if (p.kind === 'mouse' && e.buttons !== p.buttons) {
    // A second button was pressed or one of two was let go.
    const added = e.buttons & ~p.buttons;
    const removed = p.buttons & ~e.buttons;
    p.buttons = e.buttons;
    if (added) p.chord = true;
    if (removed && p.chord && !p.done && cell >= 0) {
      p.done = true;
      chordAt(cell);
    }
  }
  if (cell !== p.cell) {
    p.cell = cell;
    if (p.kind === 'touch') window.clearTimeout(p.timer);
  }
  invalidate();
});

canvas.addEventListener('pointerup', (e) => {
  const p = press;
  if (!p || e.pointerId !== p.id) return;
  const pt = renderer.toLogical(e.clientX, e.clientY);
  const cell = renderer.cellAt(pt.x, pt.y);
  endPress();
  if (p.target === 'face') {
    if (renderer.hitFace(pt.x, pt.y)) {
      sfx('face');
      newGame();
    }
    return;
  }
  if (cell < 0 || p.done) return;
  if (p.kind === 'mouse') {
    if (p.chord) chordAt(cell);
    else if (p.left) {
      if (flagMode) flagAt(cell);
      else openAt(cell);
    }
  } else if (!p.long) {
    tapAt(cell, true);
  }
});

canvas.addEventListener('pointercancel', () => endPress());

// ---- keyboard input ----------------------------------------------------------------------------
canvas.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const d = dirs[e.key];
  if (d) {
    e.preventDefault();
    keyboard = true;
    const x = Math.min(game.cols - 1, Math.max(0, (cursor % game.cols) + d[0]));
    const y = Math.min(game.rows - 1, Math.max(0, Math.floor(cursor / game.cols) + d[1]));
    cursor = y * game.cols + x;
    announce(describeCell(cursor));
    invalidate();
    return;
  }
  switch (e.key) {
    case 'Enter':
    case ' ':
      e.preventDefault();
      keyboard = true;
      unlockAudio();
      if (game.state[cursor] === OPEN) chordAt(cursor);
      else if (flagMode) flagAt(cursor);
      else openAt(cursor);
      if (game.active) announce(describeCell(cursor));
      invalidate();
      break;
    case 'f':
    case 'F':
      e.preventDefault();
      keyboard = true;
      unlockAudio();
      flagAt(cursor);
      announce(describeCell(cursor));
      break;
    case 'n':
    case 'N':
    case 'F2':
      e.preventDefault();
      newGame();
      break;
  }
});

// ---- controls ----------------------------------------------------------------------------------
function syncControls(): void {
  modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode.id)));
  flagBtn.setAttribute('aria-pressed', String(flagMode));
  flagBtn.textContent = `FLAG: ${flagMode ? 'ON' : 'OFF'}`;
  soundBtn.setAttribute('aria-pressed', String(saved.sound));
  soundBtn.textContent = `SOUND: ${saved.sound ? 'ON' : 'OFF'}`;
}

modeButtons.forEach((b) =>
  b.addEventListener('click', () => {
    const next = MODES.find((m) => m.id === b.dataset.mode);
    if (!next || next === mode) return;
    mode = next;
    saved.mode = next.id;
    save();
    syncControls();
    newGame();
  }),
);

flagBtn.addEventListener('click', () => {
  flagMode = !flagMode;
  syncControls();
});

soundBtn.addEventListener('click', () => {
  saved.sound = !saved.sound;
  setSoundEnabled(saved.sound);
  unlockAudio();
  if (saved.sound) sfx('face');
  save();
  syncControls();
});

function renderBest(): void {
  bestBody.replaceChildren(
    ...MODES.map((m) => {
      const s = saved.stats[m.id];
      const tr = document.createElement('tr');
      const cells: [string, string][] = [
        ['th', m.label],
        ['td', s.best === null ? '--' : `${s.best} s`],
        ['td', `${s.won}/${s.played}`],
      ];
      for (const [tag, text] of cells) {
        const c = document.createElement(tag);
        c.textContent = text;
        if (tag === 'th') c.setAttribute('scope', 'row');
        tr.append(c);
      }
      return tr;
    }),
  );
}

bestBtn.addEventListener('click', () => {
  renderBest();
  dialog.showModal();
});
dialog.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t === dialog || t.closest('[data-close]')) dialog.close();
});
el('clearStats').addEventListener('click', () => {
  if (!window.confirm('Reset all best times and counts?')) return;
  for (const m of MODES) saved.stats[m.id] = { best: null, won: 0, played: 0 };
  save();
  renderBest();
});

// ---- starting a game ---------------------------------------------------------------------------
function newGame(): void {
  endPress();
  game = new Minesweeper(mode, makeRng());
  revealAt = new Float64Array(game.size);
  timerRunning = false;
  timerAcc = 0;
  message = '';
  cursor = (game.rows >> 1) * game.cols + (game.cols >> 1);
  wrap.classList.remove('shake');
  const key = `${mode.cols}x${mode.rows}`;
  if (key !== layoutKey) {
    layoutKey = key;
    renderer.setSize(mode.cols, mode.rows);
  }
  fit();
  updateStatus();
  invalidate();
}

syncControls();
newGame();
// Fonts and layout settle after load, so measure once more.
window.addEventListener('load', fit);

if (import.meta.env.DEV) {
  // Test hook: lets browser tests find mines and click exact cells. Not included in production builds.
  Object.assign(window, {
    __ms: {
      get game() {
        return game;
      },
      cell: (i: number) => renderer.cellCenter(i),
      face: () => renderer.faceCenter(),
      scale: () => ({ scale: renderer.scale, css: renderer.cssScale }),
    },
  });
}
