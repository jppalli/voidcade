import './styles.css';
import * as sfx from './audio/sound';
import { lineCount } from './game/board';
import { Game, MAX_BREAKS, type Mode } from './game/game';
import { createStore } from './game/progress';
import { setupBreak, setupDrag } from './game/tutorial';
import { detectLang, getLang, onLangChange, setLang, t } from './i18n';
import { startHero } from './render/choc';
import { FONT, GOLD, Scene, type TextLine } from './render/scene';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const app = $('app');
const canvas = $<HTMLCanvasElement>('stage');
const store = createStore();
const progress = store.load();
setLang(progress.lang ?? detectLang());
sfx.setSoundEnabled(progress.sound);

const scene = new Scene(canvas);
let game: Game | null = null;
let screen: 'home' | 'play' | 'result' = 'home';
let running = false;
let lastT = 0;
let shownScore = 0;
let lastSecond = -1;
let overTimer = 0;
let stopHero: (() => void) | null = null;
let placedOnce = false;
let brokeOnce = false;

/** First-time tutorial: 0 off, 1 drag, 2 break, 3 place a half, -1 between steps. */
let tut = 0;
let tutKey: 'tut1' | 'tut2' | 'tut3' = 'tut1';
let tutTarget = { r: 0, c: 0 };
let tutMode: Mode = 'timed';
let tutTimer = 0;
/** Breaks count the HUD last drew, so only real changes animate. Null right after a new game. */
let shownBreaks: number | null = null;

const persist = (): void => store.save(progress);
const vibrate = (p: number | number[]): void => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* not supported */
  }
};
const say = (msg: string): void => {
  const live = $('live');
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = msg));
};
const fmtTime = (s: number): string => {
  const v = Math.ceil(s);
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

// ------------------------------------------------------------- screens

function setScreen(next: typeof screen): void {
  screen = next;
  app.dataset.screen = next;
  $('result').hidden = next !== 'result';
  if (next === 'home') {
    running = false;
    stopHero ??= startHero($<HTMLCanvasElement>('hero'), FONT, () => scene.reduced);
  } else {
    stopHero?.();
    stopHero = null;
    if (!running) {
      running = true;
      lastT = performance.now();
      requestAnimationFrame(frame);
    }
  }
}

function renderHome(): void {
  $('kicker').textContent = t('kicker');
  $('tagline').textContent = t('tagline');
  $('playTimedL').textContent = t('playTimed');
  $('playEndlessL').textContent = t('playEndless');
  $('legal').textContent = t('legal');
  $('menuLang').textContent = t('langToggle');
  const best = Math.max(progress.best.timed, progress.best.endless);
  $('homeBest').textContent = best > 0 ? `${t('best')} · ${best.toLocaleString(getLang())}` : '';
  syncSound();
}

function showHome(): void {
  clearTimeout(overTimer);
  stopTutorial();
  scene.cancelDrag();
  setScreen('home');
  renderHome();
}

function startGame(mode: Mode): void {
  clearTimeout(overTimer);
  stopTutorial();
  if (!progress.tutorialDone) {
    startTutorial(mode);
    return;
  }
  game = new Game(mode);
  scene.setGame(game);
  shownScore = 0;
  shownBreaks = null;
  hideNote();
  lastSecond = -1;
  placedOnce = false;
  brokeOnce = false;
  app.dataset.mode = mode;
  setScreen('play');
  renderHud();
  relayout();
  canvas.focus({ preventScroll: true });
}

// ----------------------------------------------------------- tutorial

/** A short guided board before the first real game, Block Blast style: drag, then break. */
function startTutorial(mode: Mode): void {
  tutMode = mode;
  app.dataset.tut = '1';
  game = new Game('endless');
  scene.setGame(game);
  shownScore = 0;
  shownBreaks = null;
  hideNote();
  app.dataset.mode = 'endless';
  tutStep(1);
  setScreen('play');
  renderHud();
  relayout();
  canvas.focus({ preventScroll: true });
}

function tutStep(step: 1 | 2 | 3): void {
  if (!game) return;
  tut = step;
  if (step === 1) tutTarget = setupDrag(game);
  if (step === 2) tutTarget = setupBreak(game);
  tutKey = step === 1 ? 'tut1' : step === 2 ? 'tut2' : 'tut3';
  scene.coach = step === 2 ? { text: t(tutKey), tap: 0 } : { text: t(tutKey), drag: { index: 0, ...tutTarget } };
  say(t(tutKey));
}

function stopTutorial(): void {
  clearTimeout(tutTimer);
  tut = 0;
  scene.coach = null;
  delete app.dataset.tut;
}

/** Runs after a tutorial piece lands on its target and snaps the row. */
function tutAfterPlace(): void {
  if (!game) return;
  const step = tut;
  tut = -1;
  scene.coach = null;
  game.tray = [];
  if (step === 1) {
    tutTimer = window.setTimeout(() => tutStep(2), 900);
    return;
  }
  progress.tutorialDone = true;
  progress.seenTips = true;
  persist();
  // Let the row-snap banner finish before the send-off, then give it time to be read.
  tutTimer = window.setTimeout(() => {
    scene.banner([{ text: t('tutDone').toUpperCase(), size: 0.72, color: GOLD }], { big: true, life: 1.7 });
    sfx.fanfare();
    say(t('tutDone'));
  }, 1000);
  const mode = tutMode;
  overTimer = window.setTimeout(() => {
    sfx.uiClick();
    startGame(mode);
  }, 2800);
}

function renderHud(): void {
  if (!game) return;
  $('scoreL').textContent = t('score');
  $('timeL').textContent = t('time');
  $('bestL').textContent = t('best');
  $('breaksL').textContent = t('breaks');
  $('back').setAttribute('aria-label', t('back'));
  canvas.setAttribute('aria-label', t('stage'));
  const hint = $('hint');
  hint.textContent = t('hint');
  hint.classList.toggle('hide', progress.seenTips || tut !== 0);
  if (scene.coach) scene.coach.text = t(tutKey);
  syncSound();
  updateHud();
}

/** Restarts a one-shot CSS animation class. */
function replay(el: Element, cls: string, others: string[] = []): void {
  el.classList.remove(cls, ...others);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

let noteTimer = 0;
/** A short message next to the breaks counter: earning one, or why a bar can't be broken. */
function note(text: string, kind: 'good' | 'bad'): void {
  const el = $('breakNote');
  el.textContent = text;
  el.dataset.kind = kind;
  replay(el, 'show');
  $('subbar').classList.add('noting');
  clearTimeout(noteTimer);
  noteTimer = window.setTimeout(hideNote, 1700);
}
function hideNote(): void {
  clearTimeout(noteTimer);
  $('breakNote').classList.remove('show');
  $('subbar').classList.remove('noting');
}

function updateHud(): void {
  if (!game) return;
  $('score').textContent = Math.round(shownScore).toLocaleString(getLang());
  $('best').textContent = Math.max(progress.best[game.mode], game.score).toLocaleString(getLang());
  if (game.mode === 'timed') {
    $('time').textContent = fmtTime(game.timeLeft);
    $('timerBox').classList.toggle('warn', game.timeLeft <= 10 && !game.over);
  }
  const icons = $('breakIcons');
  if (icons.childElementCount !== MAX_BREAKS) {
    icons.textContent = '';
    for (let i = 0; i < MAX_BREAKS; i++) icons.append(document.createElement('i'));
  }
  const n = game.breaks;
  const els = [...icons.children];
  els.forEach((el, i) => el.classList.toggle('off', i >= n));
  // Animate only the fingers that changed: snapped off when used, popped in when earned.
  if (shownBreaks !== null && n !== shownBreaks) {
    if (n > shownBreaks) for (let i = shownBreaks; i < n; i++) replay(els[i], 'gain', ['use']);
    else for (let i = n; i < shownBreaks; i++) replay(els[i], 'use', ['gain']);
    replay($('breaksBox'), n > shownBreaks ? 'flash' : 'spend', ['flash', 'spend']);
  }
  shownBreaks = n;
  $('breaksBox').classList.toggle('empty', n === 0);
  icons.setAttribute('aria-label', `${t('breaks')}: ${n}`);
  $('combo').textContent = game.streak >= 2 ? `Combo x${game.streak}` : '';
}

function relayout(): void {
  const rect = app.getBoundingClientRect();
  const sub = $('subbar').getBoundingClientRect();
  const hint = $('hint');
  const bottom = progress.seenTips || tut !== 0 ? 16 : rect.bottom - hint.getBoundingClientRect().top + 10;
  scene.resize(rect.width, rect.height, Math.min(2, window.devicePixelRatio || 1), sub.bottom - rect.top + 12, bottom);
}

// --------------------------------------------------------------- loop

function frame(now: number): void {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  if (game && screen === 'play' && !document.hidden) {
    const wasOver = game.over;
    game.tick(dt);
    if (game.mode === 'timed') {
      const sec = Math.ceil(game.timeLeft);
      if (sec !== lastSecond) {
        lastSecond = sec;
        if (sec <= 10 && sec > 0) sfx.tick();
      }
    }
    if (!wasOver && game.over) onOver();
  }
  if (game) {
    shownScore += (game.score - shownScore) * (1 - Math.exp(-dt * 10));
    if (Math.abs(game.score - shownScore) < 0.5) shownScore = game.score;
    if (screen === 'play') updateHud();
  }
  scene.update(dt);
  scene.draw();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------ actions

function clearLabel(n: number): string {
  return n >= 4 ? 'MEGA BREAK!' : n === 3 ? 'TRIPLE BREAK!' : n === 2 ? 'DOUBLE BREAK!' : 'BREAK!';
}

function tryPlace(index: number, r: number, c: number): boolean {
  if (!game) return false;
  // The tutorial only accepts the move it is showing.
  if (tut !== 0 && (tut === 2 || tut === -1 || r !== tutTarget.r || c !== tutTarget.c)) {
    sfx.invalid();
    return false;
  }
  const res = game.place(index, r, c);
  if (!res) {
    sfx.invalid();
    return false;
  }
  const inTutorial = tut !== 0;
  scene.onPlaced(res);
  sfx.drop();
  placedOnce = true;
  learnTips();
  const n = lineCount(res.lines);
  if (n > 0) {
    sfx.snap(n, res.streak);
    vibrate(n > 1 ? [18, 30, 18] : 16);
    // One banner per clear, with everything stacked so nothing overlaps.
    const lines: TextLine[] = [];
    if (res.perfect) {
      sfx.perfect();
      lines.push({ text: t('perfect').toUpperCase(), size: 0.6, color: GOLD });
    }
    lines.push({ text: clearLabel(n), size: n > 1 ? 1 : 0.86 });
    lines.push({ text: `+${res.points.toLocaleString(getLang())}`, size: 0.52, color: GOLD });
    if (res.streak >= 2) lines.push({ text: `COMBO x${res.streak}`, size: 0.4 });
    scene.banner(lines, { life: res.perfect ? 1.5 : 1.15 });
    if (res.gainedBreak) note(t('plusBreak').toUpperCase(), 'good');
    say(`${clearLabel(n)} +${res.points}`);
  }
  updateHud();
  if (inTutorial) tutAfterPlace();
  else if (game.over) onOver();
  return true;
}

function tryBreak(index: number): void {
  if (!game || game.over) return;
  if (tut !== 0 && tut !== 2) {
    sfx.invalid();
    scene.nudge(index);
    return;
  }
  const blocker = game.breakBlocker(index);
  if (blocker) {
    sfx.invalid();
    scene.nudge(index);
    const msg = blocker === 'none-left' ? t('noBreaks') : blocker === 'tray-full' ? t('trayFull') : t('tooSmall');
    note(msg.toUpperCase(), 'bad');
    say(msg);
    return;
  }
  const res = game.breakPiece(index);
  if (!res) return;
  scene.onBroken(res);
  sfx.breakBar();
  vibrate(12);
  brokeOnce = true;
  learnTips();
  updateHud();
  if (tut === 2) tutStep(3);
  else if (game.over) onOver();
}

function learnTips(): void {
  if (progress.seenTips || !placedOnce || !brokeOnce) return;
  progress.seenTips = true;
  persist();
  $('hint').classList.add('hide');
}

function onOver(): void {
  if (!game) return;
  scene.cancelDrag();
  scene.kbIndex = -1;
  sfx.gameOver();
  vibrate(40);
  const label = game.reason === 'time' ? t('timeUp') : t('stuck');
  hideNote();
  scene.banner([{ text: label.toUpperCase(), size: 0.8 }], { big: true, life: 2 });
  clearTimeout(overTimer);
  overTimer = window.setTimeout(showResult, 1300);
}

function showResult(): void {
  if (!game) return;
  const g = game;
  const better = g.score > progress.best[g.mode];
  if (better) {
    progress.best[g.mode] = g.score;
    persist();
  }
  $('resKicker').textContent = g.mode === 'timed' ? t('resTimed') : t('resEndless');
  $('resTitle').textContent = g.reason === 'time' ? t('timeUp') : t('stuck');
  const nb = $('resNew');
  nb.hidden = !better || g.score === 0;
  nb.textContent = '★ ' + t('newBest');
  const list = $('resStats');
  list.textContent = '';
  const rows: [string, number][] = [
    [t('statLines'), g.linesTotal],
    [t('statCombo'), g.bestStreak],
    [t('statBreaks'), g.breaksUsed],
    [t('best'), progress.best[g.mode]],
  ];
  for (const [k, v] of rows) {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><b></b>';
    li.querySelector('span')!.textContent = k;
    li.querySelector('b')!.textContent = v.toLocaleString(getLang());
    list.append(li);
  }
  $('resAgain').textContent = t('again');
  $('resShare').textContent = t('share');
  $('resMenu').textContent = t('menu');
  setScreen('result');
  if (better && g.score > 0) sfx.fanfare();

  // Count the score up.
  const el = $('resScore');
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / 900);
    el.textContent = Math.round(g.score * (1 - Math.pow(1 - k, 3))).toLocaleString(getLang());
    if (k < 1 && screen === 'result') requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  $('resAgain').focus();
  say(`${$('resTitle').textContent}. ${g.score}`);
}

async function share(): Promise<void> {
  if (!game) return;
  const text = t('shareText').replace('{n}', game.score.toLocaleString(getLang()));
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) {
      await navigator.share({ title: 'KitKat Break Time', text, url });
      return;
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    $('resShare').textContent = t('copied');
    setTimeout(() => ($('resShare').textContent = t('share')), 1600);
  } catch {
    /* share cancelled */
  }
}

// -------------------------------------------------------------- input

interface Pending {
  index: number;
  id: number;
  x: number;
  y: number;
  touch: boolean;
}
let pending: Pending | null = null;
let pointerId: number | null = null;

const local = (e: PointerEvent) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlockAudio();
  if (!game || game.over || screen !== 'play' || pointerId !== null || tut === -1) return;
  const { x, y } = local(e);
  const index = scene.hitTray(x, y);
  if (index < 0) return;
  pointerId = e.pointerId;
  pending = { index, id: game.tray[index].id, x, y, touch: e.pointerType !== 'mouse' };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* optional */
  }
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== pointerId || !game) return;
  const { x, y } = local(e);
  // In the break step of the tutorial the bar can only be tapped.
  if (pending && tut !== 2 && Math.hypot(x - pending.x, y - pending.y) > 8) {
    scene.startDrag(pending.index, pending.x, pending.y, pending.touch);
    sfx.pick();
    pending = null;
  }
  scene.moveDrag(x, y);
});

const release = (e: PointerEvent, cancelled: boolean): void => {
  if (e.pointerId !== pointerId) return;
  pointerId = null;
  if (pending) {
    // A tap without dragging snaps the bar in two.
    const p = pending;
    pending = null;
    if (!cancelled && game?.tray[p.index]?.id === p.id) tryBreak(p.index);
    return;
  }
  if (cancelled) {
    scene.endDrag();
    return;
  }
  const drop = scene.endDrag();
  if (drop) tryPlace(drop.index, drop.r, drop.c);
};
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  sfx.unlockAudio();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') {
    if (screen !== 'home') showHome();
    return;
  }
  if (screen !== 'play' || !game || game.over) return;
  if (/^[1-9]$/.test(e.key)) {
    const i = Number(e.key) - 1;
    if (game.tray[i]) {
      scene.setKeyboard(i);
      scene.clampCursor();
      sfx.pick();
    }
    return;
  }
  if (scene.kbIndex < 0) return;
  const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  if (moves[e.key]) {
    e.preventDefault();
    scene.moveCursor(...moves[e.key]);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    const i = scene.kbIndex;
    if (tryPlace(i, scene.kbCursor.r, scene.kbCursor.c)) scene.setKeyboard(-1);
  } else if (e.key === 'b' || e.key === 'B') {
    const i = scene.kbIndex;
    scene.setKeyboard(-1);
    tryBreak(i);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) scene.cancelDrag();
});

// ------------------------------------------------------------ buttons

function syncSound(): void {
  const label = progress.sound ? t('soundOn') : t('soundOff');
  for (const id of ['menuSound', 'hudSound']) {
    const b = $(id);
    b.textContent = '♪';
    b.setAttribute('aria-pressed', String(progress.sound));
    b.setAttribute('aria-label', label);
    b.title = label;
  }
}

function toggleSound(): void {
  progress.sound = !progress.sound;
  sfx.setSoundEnabled(progress.sound);
  persist();
  syncSound();
  sfx.unlockAudio();
  sfx.uiClick();
}

const go = (mode: Mode) => () => {
  sfx.unlockAudio();
  sfx.uiClick();
  startGame(mode);
};
$('playTimed').addEventListener('click', go('timed'));
$('playEndless').addEventListener('click', go('endless'));
$('menuSound').addEventListener('click', toggleSound);
$('hudSound').addEventListener('click', toggleSound);
$('menuLang').addEventListener('click', () => {
  setLang(getLang() === 'en' ? 'es' : 'en');
  progress.lang = getLang();
  persist();
});
$('back').addEventListener('click', () => {
  sfx.uiClick();
  showHome();
});
$('resAgain').addEventListener('click', () => game && go(game.mode)());
$('resShare').addEventListener('click', () => void share());
$('resMenu').addEventListener('click', () => {
  sfx.uiClick();
  showHome();
});

onLangChange(() => {
  if (screen === 'home') renderHome();
  else {
    renderHud();
    if (screen === 'result') showResult();
  }
});

new ResizeObserver(() => {
  if (screen !== 'home') relayout();
}).observe(app);

setScreen('home');
renderHome();
