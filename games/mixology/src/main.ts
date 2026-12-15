import './styles.css';
import { clink, ding, fanfare, pourStart, pourStop, pourUpdate, setSoundEnabled, stirSound, thud, tick, uiClick, unlockAudio } from './audio/sound';
import { DECOYS, INGREDIENTS, type IngredientId } from './data/ingredients';
import { RECIPES, RECIPE_BY_ID, type Recipe } from './data/recipes';
import { hashString, mulberry32 } from './game/color';
import { Flow, POUR } from './game/pour';
import { createStore, recordStars } from './game/progress';
import { gradeFor, tolerance, type Grade, type ScoreResult } from './game/scoring';
import { rankFor, totalStars } from './game/rank';
import { Session, mixLayers, type Mode } from './game/session';
import { detectLang, getLang, onLangChange, pick, setLang, t } from './i18n';
import { renderPreview, Scene } from './render/scene';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const app = $('app');
const canvas = $<HTMLCanvasElement>('stage');
const live = $('live');
const store = createStore();
const progress = store.load();
setLang(progress.lang ?? detectLang());

const scene = new Scene(canvas);
const flow = new Flow();

type Screen = 'home' | 'menu' | 'play' | 'serving' | 'memo' | 'result';
let screen: Screen = 'home';
let mode: Mode = progress.mode;
let session: Session | null = null;
let pourIng: IngredientId | null = null;
let pointerId: number | null = null;
let soundPouring = false;
let fullShown = false;
let lastGrade: Partial<Record<IngredientId, Grade>> = {};
let streak = 0;
let chipTick = 0;
let score: ScoreResult | null = null;
let running = false;
let lastT = 0;

const fmt = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const say = (msg: string): void => {
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = msg));
};
const vibrate = (ms: number): void => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
};
const persist = (): void => store.save(progress);

// ------------------------------------------------------------------ screens

function setScreen(next: Screen): void {
  screen = next;
  app.dataset.screen = next;
  $('memo').hidden = next !== 'memo';
  $('result').hidden = next !== 'result';
  if (next === 'menu' || next === 'home') stopLoop();
  else startLoop();
}

function startLoop(): void {
  if (running) return;
  running = true;
  lastT = performance.now();
  requestAnimationFrame(frame);
}

function stopLoop(): void {
  running = false;
}

function frame(now: number): void {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
  lastT = now;
  if (screen !== 'memo') {
    if (screen === 'play') stepPour(dt);
    scene.update(dt);
  }
  scene.draw();
  requestAnimationFrame(frame);
}

// --------------------------------------------------------------------- menu

const STAR_PATH = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z';
const starSvg = (on: boolean): string => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
const starRow = (n: number): string => [0, 1, 2].map((i) => starSvg(i < n)).join('');

/** Average colour of a finished drink, used to tint each recipe tile. */
function drinkColor(r: Recipe): string {
  const { rgb } = mixLayers(r.steps.map((s) => ({ ing: s.ing, ml: s.ml })));
  return `rgb(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])})`;
}

function renderRank(): void {
  const total = totalStars(progress);
  const { rank, next, progress: frac } = rankFor(total);
  $('rankLabel').textContent = `${t('rank')} · ★ ${total}`;
  $('rankName').textContent = pick(rank.name);
  $('rankSub').textContent = next ? `${next.at - total} ★ ${t('toRank')} ${pick(next.name)}` : `★ ${total} / ${total}`;
  requestAnimationFrame(() => ($('rankFill').style.width = `${Math.max(4, Math.round(frac * 100))}%`));
}

function renderHome(): void {
  $('homeKicker').textContent = t('homeKicker');
  $('tagline').textContent = t('tagline');
  $('playLabel').textContent = t('play');
  $('disclaimer').textContent = t('disclaimer');
  $('menuLang').textContent = t('langToggle');
  const total = totalStars(progress);
  $('homeRank').textContent = `${t('rank')}: ${pick(rankFor(total).rank.name)} · ★ ${total}`;
  syncSoundButtons();
  requestAnimationFrame(() => renderPreview($<HTMLCanvasElement>('heroGlass'), RECIPE_BY_ID['negroni']));
}

function showHome(): void {
  setScreen('home');
  renderHome();
}

function renderMenu(): void {
  $('pickTitle').textContent = t('choose');
  $('pickBack').setAttribute('aria-label', t('back'));
  $('mGuidedT').textContent = t('modeGuided');
  $('mGuidedS').textContent = t('modeGuidedHint');
  $('mMemoryT').textContent = t('modeMemory');
  $('mMemoryS').textContent = t('modeMemoryHint');
  renderRank();
  document.querySelectorAll<HTMLElement>('#modes .mode').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === mode)));

  const list = $('cards');
  list.textContent = '';
  RECIPES.forEach((r, i) => {
    const best = progress.stars[r.id] ?? { guided: 0, memory: 0 };
    const here = best[mode];
    const other = best[mode === 'guided' ? 'memory' : 'guided'];
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile' + (best.guided === 3 && best.memory === 3 ? ' mastered' : '');
    b.dataset.id = r.id;
    b.style.setProperty('--c', drinkColor(r));
    b.setAttribute('aria-label', `${i + 1}. ${pick(r.name)}. ${t('bestGuided')} ${best.guided} ${t('stars')}. ${t('bestMemory')} ${best.memory} ${t('stars')}.`);
    const otherName = mode === 'guided' ? t('bestMemory') : t('bestGuided');
    b.innerHTML =
      `<div class="art"><span class="no">${String(i + 1).padStart(2, '0')}</span>` +
      `<span class="alt" title="${otherName}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>${other}</span>` +
      `<canvas></canvas></div><div class="info"><h3></h3><p></p>` +
      `<div class="foot"><div class="stars">${starRow(here)}</div><span class="go">${t('play')}</span></div></div>`;
    b.querySelector('h3')!.textContent = pick(r.name);
    b.querySelector('p')!.textContent = pick(r.tagline);
    li.append(b);
    list.append(li);
  });
  requestAnimationFrame(() => {
    list.querySelectorAll<HTMLCanvasElement>('canvas').forEach((c, i) => renderPreview(c, RECIPES[i]));
  });
}

function showMenu(): void {
  endPour();
  pourStop();
  soundPouring = false;
  setScreen('menu');
  renderMenu();
}

// --------------------------------------------------------------------- play

function shelfFor(recipe: Recipe, m: Mode): IngredientId[] {
  const own = recipe.steps.map((s) => s.ing);
  if (m === 'guided') return own;
  const rnd = mulberry32(hashString(recipe.id));
  const pool = DECOYS.filter((d) => !own.includes(d));
  const decoys: IngredientId[] = [];
  if (pool.includes('aperol')) decoys.push('aperol');
  const rest = pool.filter((d) => !decoys.includes(d)).sort(() => rnd() - 0.5);
  while (decoys.length < 3 && rest.length) decoys.push(rest.shift()!);
  return [...own, ...decoys].sort(() => rnd() - 0.5);
}

function startRecipe(id: string): void {
  const recipe = RECIPE_BY_ID[id];
  if (!recipe) return;
  session = new Session(recipe, mode);
  score = null;
  lastGrade = {};
  streak = 0;
  fullShown = false;
  app.dataset.mode = mode;
  scene.load(session, shelfFor(recipe, mode));
  scene.onIceLand = () => clink(0.7);
  scene.onStirStart = () => stirSound();
  scene.onServed = finishServe;
  scene.onGarnish = () => clink(0.45);
  scene.selected = mode === 'guided' ? recipe.steps[0].ing : null;
  scene.showHold = mode === 'guided' && !progress.seenHold;
  setScreen('play');
  buildHud();
  relayout();
  $('hint').classList.remove('hide');
  canvas.focus({ preventScroll: true });
  if (mode === 'memory') openMemo('start');
  say(pick(recipe.name));
}

function buildHud(): void {
  if (!session) return;
  const r = session.recipe;
  const modeName = mode === 'guided' ? t('modeGuided') : t('modeMemory');
  $('recipeName').textContent = pick(r.name);
  $('recipeSub').textContent = modeName;
  $('barTitle').textContent = pick(r.name);
  $('tOrderL').textContent = t('order');
  $('tNo').textContent = `#${RECIPES.indexOf(r) + 1}`;
  $('ticketHidden').textContent = t('hidden');
  $('peek').textContent = t('peek');
  $('serveLabel').textContent = t('serve');
  $('dump').textContent = t('startOver');
  $('hint').textContent = mode === 'guided' ? t('hintHold') : t('hintMemory');
  $('memoGo').textContent = t('ready');
  syncSoundButtons();

  const chips = $('chips');
  chips.textContent = '';
  if (mode === 'guided') {
    for (const st of r.steps) {
      const ing = INGREDIENTS[st.ing];
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'row';
      b.dataset.ing = st.ing;
      b.style.setProperty('--c', ing.color);
      b.innerHTML = '<span class="dot"></span><span class="n"></span><span class="lead"></span><span class="ml"></span>';
      (b.querySelector('.n') as HTMLElement).textContent = pick(ing.name);
      b.addEventListener('click', () => select(st.ing));
      li.append(b);
      chips.append(li);
    }
  }
  updateChips();
}

function updateChips(): void {
  if (!session) return;
  const serve = $<HTMLButtonElement>('serve');
  serve.disabled = session.volume < 0.5 || screen !== 'play';
  $<HTMLButtonElement>('dump').disabled = session.volume < 0.5 || screen !== 'play';
  const complete = session.recipe.steps.every((st) => gradeFor(st.ml, session!.poured(st.ing)) === 'perfect');
  serve.classList.toggle('ready', mode === 'guided' && complete && screen === 'play');
  if (mode !== 'guided') return;
  document.querySelectorAll<HTMLElement>('#chips .row').forEach((chip) => {
    const ing = chip.dataset.ing as IngredientId;
    const step = session!.recipe.steps.find((s) => s.ing === ing)!;
    const poured = session!.poured(ing);
    const grade = gradeFor(step.ml, poured);
    chip.style.setProperty('--p', String(Math.min(1, poured / step.ml)));
    chip.classList.toggle('is-sel', scene.selected === ing);
    chip.classList.toggle('is-done', grade === 'perfect');
    chip.classList.toggle('is-over', poured > step.ml + tolerance(step.ml));
    (chip.querySelector('.ml') as HTMLElement).textContent = poured > 0.05 ? `${poured.toFixed(poured < 10 ? 1 : 0)} / ${fmt(step.ml)} ${t('ml')}` : `${fmt(step.ml)} ${t('ml')}`;
  });
}

/** Wide screens pin the order ticket to the left and the glass moves right of it. Narrow ones put it across the top. */
function relayout(): void {
  const rect = app.getBoundingClientRect();
  // offset* ignores the ticket's slide-in transform, so this is stable while it animates.
  const ticket = $('ticket');
  const wide = rect.width >= 900;
  const topInset = wide ? 64 : ticket.offsetTop + ticket.offsetHeight + 4;
  const leftInset = wide ? ticket.offsetLeft + ticket.offsetWidth + 12 : 0;
  app.style.setProperty('--ticket-bottom', `${ticket.offsetTop + ticket.offsetHeight}px`);
  scene.resize(rect.width, rect.height, Math.min(2, window.devicePixelRatio || 1), topInset, leftInset);
  app.style.setProperty('--shelf-h', `${scene.shelfH}px`);
}

function select(ing: IngredientId): void {
  if (screen !== 'play' || !scene.slots.some((s) => s.ing === ing)) return;
  if (scene.selected !== ing) {
    scene.selected = ing;
    tick();
    updateChips();
  }
}

function nextIncomplete(after: IngredientId): IngredientId | null {
  if (!session) return null;
  const steps = session.recipe.steps;
  const start = steps.findIndex((s) => s.ing === after);
  for (let k = 1; k <= steps.length; k++) {
    const st = steps[(start + k) % steps.length];
    if (st.ing !== after && gradeFor(st.ml, session.poured(st.ing)) === 'missing') return st.ing;
  }
  for (let k = 1; k <= steps.length; k++) {
    const st = steps[(start + k) % steps.length];
    if (st.ing !== after && session.poured(st.ing) < st.ml - tolerance(st.ml)) return st.ing;
  }
  return null;
}

// ------------------------------------------------------------------ pouring

function beginPour(ing: IngredientId): void {
  if (!session || screen !== 'play') return;
  if (session.full) {
    showFull();
    return;
  }
  if (pourIng && pourIng !== ing && flow.active) {
    finishPour();
    flow.cut();
  }
  pourIng = ing;
  flow.press();
  $('hint').classList.add('hide');
  if (scene.showHold) {
    scene.showHold = false;
    progress.seenHold = true;
    persist();
  }
}

function endPour(): void {
  flow.release();
  pointerId = null;
}

function showFull(): void {
  if (fullShown) return;
  fullShown = true;
  scene.popText(t('full'), '#ffd98a', 22);
  thud();
  vibrate(30);
  say(t('full'));
}

function stepPour(dt: number): void {
  if (!session) return;
  const before = pourIng ? session.poured(pourIng) : 0;
  const ml = flow.step(dt);
  if (pourIng && ml > 0) {
    const took = session.pour(pourIng, ml);
    if (took < ml - 1e-9) {
      flow.cut();
      showFull();
    }
    const step = session.recipe.steps.find((s) => s.ing === pourIng);
    if (mode === 'guided' && step) {
      const after = session.poured(pourIng);
      if (before < step.ml && after >= step.ml) {
        tick();
        vibrate(8);
      }
    }
  }
  scene.pouring = flow.active ? pourIng : null;
  scene.flow01 = flow.flow / POUR.maxRate;

  if (flow.active && pourIng) {
    if (!soundPouring) {
      pourStart(INGREDIENTS[pourIng].fizz);
      soundPouring = true;
    }
    pourUpdate(scene.flow01, scene.glass ? scene.glass.vol.level(session.volume) : 0);
    chipTick += dt;
    if (chipTick > 0.08) {
      chipTick = 0;
      updateChips();
    }
  } else if (soundPouring) {
    soundPouring = false;
    pourStop();
    finishPour();
  }
}

/** Called once a pour (a hold or a tap, plus its drip) has fully stopped. */
function finishPour(): void {
  if (!session || !pourIng) return;
  const ing = pourIng;
  const step = session.recipe.steps.find((s) => s.ing === ing);
  updateChips();
  if (mode !== 'guided' || !step) return;

  const poured = session.poured(ing);
  const grade = gradeFor(step.ml, poured);
  const diff = poured - step.ml;
  const prev = lastGrade[ing];
  lastGrade[ing] = grade;
  say(`${pick(INGREDIENTS[ing].name)}: ${fmt(Math.round(poured * 10) / 10)} / ${fmt(step.ml)} ${t('ml')}`);

  if (grade === 'perfect' && prev !== 'perfect') {
    streak += 1;
    ding(Math.min(streak - 1, 7) * 2);
    vibrate(14);
    scene.popText(streak > 1 ? `${t('perfectPour')} x${streak}` : t('perfectPour'), '#7be0a6');
    const g = scene.glass;
    if (g) scene.sparkleAt(g.cx, g.topY + 6, 14, '#9ff0c0');
  } else if (diff > tolerance(step.ml) && !overShown.has(ing)) {
    streak = 0;
    overShown.add(ing);
    scene.popText(`${t('over')} +${diff.toFixed(1)}`, '#ff6b6b', 22);
    vibrate(24);
  }
  if (diff <= tolerance(step.ml)) overShown.delete(ing);

  if (grade === 'perfect' || diff > 0) {
    const next = nextIncomplete(ing);
    if (next) select(next);
  }
}
const overShown = new Set<IngredientId>();

// ------------------------------------------------------------------- serving

function serve(): void {
  if (!session || screen !== 'play' || session.volume < 0.5) return;
  flow.cut();
  pourStop();
  soundPouring = false;
  pourIng = null;
  scene.pouring = null;
  scene.flow01 = 0;
  score = session.score();
  setScreen('serving');
  updateChips();
  scene.startServe(score.stars);
}

function startOver(): void {
  if (!session || screen !== 'play') return;
  flow.cut();
  pourStop();
  soundPouring = false;
  pourIng = null;
  session.reset();
  lastGrade = {};
  overShown.clear();
  streak = 0;
  fullShown = false;
  scene.reset();
  scene.selected = mode === 'guided' ? session.recipe.steps[0].ing : null;
  updateChips();
  uiClick();
}

function finishServe(): void {
  if (!session || !score) return;
  const r = session.recipe;
  const better = recordStars(progress, r.id, mode, score.stars);
  persist();
  fanfare(score.stars);
  buildResult(r, score, better);
  setScreen('result');
  $<HTMLButtonElement>(!$('resNext').hidden ? 'resNext' : 'resAgain').focus();
}

const nextRecipe = (r: Recipe): Recipe | null => RECIPES[RECIPES.findIndex((x) => x.id === r.id) + 1] ?? null;

let countTimer = 0;

function buildResult(r: Recipe, s: ScoreResult, better: boolean): void {
  $('resName').textContent = pick(r.name);
  $('resTitle').textContent = t(`title${s.stars}` as 'title0');
  const box = $('resStars');
  box.innerHTML = starRow(s.stars);
  box.querySelectorAll<SVGElement>('svg.on').forEach((svg, i) => svg.style.setProperty('--d', `${0.3 + i * 0.3}s`));

  // The accuracy number counts up so the result lands with some drama.
  const target = Math.round(s.accuracy * 100);
  const acc = $('resAcc');
  window.cancelAnimationFrame(countTimer);
  const t0 = performance.now();
  const paint = (v: number) => (acc.innerHTML = `<b>${v}%</b> ${t('accuracy')}`);
  const tickUp = (now: number) => {
    const k = Math.min(1, (now - t0) / 900);
    paint(Math.round(target * (1 - Math.pow(1 - k, 3))));
    if (k < 1) countTimer = requestAnimationFrame(tickUp);
  };
  paint(0);
  countTimer = requestAnimationFrame(tickUp);

  const nb = $('resNew');
  nb.hidden = !better || s.stars === 0;
  nb.textContent = '★ ' + t('newBest');

  const list = $('resItems');
  list.textContent = '';
  const row = (color: string, name: string, nums: string, grade: string, label: string) => {
    const li = document.createElement('li');
    li.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="n"></span><span class="g"></span>';
    (li.querySelector('.sw') as HTMLElement).style.background = color;
    li.querySelector('.nm')!.textContent = name;
    li.querySelector('.n')!.textContent = nums;
    const g = li.querySelector('.g') as HTMLElement;
    g.textContent = label;
    g.className = `g ${grade}`;
    list.append(li);
  };
  const label: Record<Grade, string> = { perfect: t('perfect'), close: t('close_'), off: t('off'), missing: t('missing') };
  for (const it of s.items) {
    const ing = INGREDIENTS[it.ing];
    row(ing.color, pick(ing.name), `${it.poured.toFixed(1)} / ${fmt(it.target)} ${t('ml')}`, it.grade, label[it.grade]);
  }
  for (const ex of s.extras) {
    const ing = INGREDIENTS[ex.ing];
    row(ing.color, pick(ing.name), `${ex.ml.toFixed(1)} ${t('ml')}`, 'extra', t('notInRecipe'));
  }
  const note = $('resPeek');
  note.hidden = !s.peeked;
  note.textContent = t('peekedNote');
  $('resFactT').textContent = t('didYouKnow');
  $('resFact').textContent = pick(r.fact);
  $('resNext').textContent = t('next');
  const hasNext = !!nextRecipe(r) && s.stars > 0;
  $('resNext').hidden = !hasNext;
  $('resAgain').classList.toggle('primary', !hasNext);
  $('resAgain').textContent = t('again');
  $('resMenu').textContent = t('menu');
  say(`${pick(r.name)}: ${t(`title${s.stars}` as 'title0')}. ${Math.round(s.accuracy * 100)}%`);
}

// ------------------------------------------------------------------- memorize

let memoTimer = 0;

function openMemo(kind: 'start' | 'peek'): void {
  if (!session) return;
  if (kind === 'peek') {
    if (screen !== 'play') return;
    session.peeked = true;
    flow.cut();
    pourStop();
    soundPouring = false;
  }
  const r = session.recipe;
  $('memoTitle').textContent = t('memorize');
  $('memoName').textContent = pick(r.name);
  const list = $('memoList');
  list.textContent = '';
  for (const st of r.steps) {
    const ing = INGREDIENTS[st.ing];
    const li = document.createElement('li');
    li.innerHTML = '<span class="sw"></span><span class="nm"></span><span class="v"></span>';
    (li.querySelector('.sw') as HTMLElement).style.background = ing.color;
    li.querySelector('.nm')!.textContent = pick(ing.name);
    li.querySelector('.v')!.textContent = `${fmt(st.ml)} ${t('ml')}`;
    list.append(li);
  }
  $('memoMethod').textContent = pick(r.method);
  $('memoGo').textContent = t('ready');
  const bar = $('memoBar');
  const secs = kind === 'start' ? 9 : 5;
  bar.classList.remove('run');
  bar.style.setProperty('--dur', `${secs}s`);
  void bar.offsetWidth;
  bar.classList.add('run');
  window.clearTimeout(memoTimer);
  memoTimer = window.setTimeout(closeMemo, secs * 1000);
  setScreen('memo');
  $('memoGo').focus();
}

function closeMemo(): void {
  if (screen !== 'memo') return;
  window.clearTimeout(memoTimer);
  setScreen('play');
  updateChips();
  canvas.focus({ preventScroll: true });
  lastT = performance.now();
}

// ------------------------------------------------------------------- settings

function syncSoundButtons(): void {
  const label = progress.sound ? t('soundOn') : t('soundOff');
  for (const id of ['menuSound', 'hudSound']) {
    const b = $(id);
    b.setAttribute('aria-pressed', String(progress.sound));
    b.setAttribute('aria-label', label);
    b.title = label;
  }
  $('menuSound').textContent = '♪';
  $('hudSound').textContent = '♪';
}

function toggleSound(): void {
  progress.sound = !progress.sound;
  setSoundEnabled(progress.sound);
  persist();
  syncSoundButtons();
  unlockAudio();
  uiClick();
}

function toggleLang(): void {
  setLang(getLang() === 'en' ? 'es' : 'en');
  progress.lang = getLang();
  persist();
}

onLangChange(() => {
  if (screen === 'home') renderHome();
  else if (screen === 'menu') renderMenu();
  else {
    buildHud();
    relayout();
    if (screen === 'result' && session && score) buildResult(session.recipe, score, false);
    if (screen === 'memo') openMemoRefresh();
  }
});

function openMemoRefresh(): void {
  if (!session) return;
  const r = session.recipe;
  $('memoTitle').textContent = t('memorize');
  $('memoName').textContent = pick(r.name);
  $('memoMethod').textContent = pick(r.method);
  $('memoGo').textContent = t('ready');
  document.querySelectorAll<HTMLElement>('#memoList li').forEach((li, i) => {
    li.querySelector('.nm')!.textContent = pick(INGREDIENTS[r.steps[i].ing].name);
  });
}

// --------------------------------------------------------------------- input

function localPoint(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (screen !== 'play' || scene.phase !== 'pour' || pointerId !== null) return;
  const { x, y } = localPoint(e);
  const hit = scene.slotAt(x, y);
  if (hit) select(hit);
  if (!scene.selected) {
    $('hint').classList.remove('hide');
    return;
  }
  pointerId = e.pointerId;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* capture is optional */
  }
  beginPour(scene.selected);
  e.preventDefault();
});

const release = (e: PointerEvent): void => {
  if (e.pointerId === pointerId) endPour();
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
window.addEventListener('blur', endPour);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) endPour();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

let keyHeld = false;
window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const onButton = (e.target as HTMLElement | null)?.closest('button');
  if (e.key === 'Escape') {
    if (screen === 'memo') closeMemo();
    else if (screen === 'play' || screen === 'result' || screen === 'serving') showMenu();
    else if (screen === 'menu') showHome();
    return;
  }
  if (screen !== 'play') return;
  const slots = scene.slots.map((s) => s.ing);
  const idx = scene.selected ? slots.indexOf(scene.selected) : -1;
  switch (e.key) {
    case 'ArrowLeft':
      select(slots[(idx <= 0 ? slots.length : idx) - 1]);
      e.preventDefault();
      return;
    case 'ArrowRight':
      select(slots[(idx + 1) % slots.length]);
      e.preventDefault();
      return;
    case ' ':
    case 'Enter':
      if (onButton) return;
      e.preventDefault();
      if (!e.repeat && !keyHeld && scene.selected && pointerId === null) {
        keyHeld = true;
        beginPour(scene.selected);
      }
      return;
    case 's':
    case 'S':
      serve();
      return;
    case 'r':
    case 'R':
      startOver();
      return;
    case 'p':
    case 'P':
      if (mode === 'memory') openMemo('peek');
      return;
    default:
      if (/^[1-9]$/.test(e.key) && slots[Number(e.key) - 1]) select(slots[Number(e.key) - 1]);
  }
});
window.addEventListener('keyup', (e) => {
  if ((e.key === ' ' || e.key === 'Enter') && keyHeld) {
    keyHeld = false;
    endPour();
  }
});

// ------------------------------------------------------------------- buttons

$('cards').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.tile');
  if (!b?.dataset.id) return;
  unlockAudio();
  uiClick();
  startRecipe(b.dataset.id);
});
$('modes').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.mode');
  if (!b) return;
  mode = b.dataset.mode as Mode;
  progress.mode = mode;
  persist();
  unlockAudio();
  uiClick();
  renderMenu();
});
$('menuSound').addEventListener('click', toggleSound);
$('hudSound').addEventListener('click', toggleSound);
$('menuLang').addEventListener('click', toggleLang);
$('play').addEventListener('click', () => {
  unlockAudio();
  uiClick();
  showMenu();
});
$('pickBack').addEventListener('click', () => {
  uiClick();
  showHome();
});
$('back').addEventListener('click', () => {
  uiClick();
  showMenu();
});
$('serve').addEventListener('click', () => {
  unlockAudio();
  serve();
});
$('dump').addEventListener('click', startOver);
$('peek').addEventListener('click', () => openMemo('peek'));
$('memoGo').addEventListener('click', closeMemo);
$('resMenu').addEventListener('click', () => {
  uiClick();
  showMenu();
});
$('resAgain').addEventListener('click', () => {
  uiClick();
  if (session) startRecipe(session.recipe.id);
});
$('resNext').addEventListener('click', () => {
  uiClick();
  const n = session ? nextRecipe(session.recipe) : null;
  if (n) startRecipe(n.id);
  else showMenu();
});

new ResizeObserver(() => {
  if (screen !== 'menu' && screen !== 'home') relayout();
}).observe(app);
window.addEventListener('orientationchange', () => setTimeout(relayout, 200));

// -------------------------------------------------------------------- start

setSoundEnabled(progress.sound);
showHome();
// Canvas text uses the display font, so redraw once it has loaded.
void document.fonts?.load('600 20px Oswald').then(() => {
  if (screen === 'home') renderHome();
});
