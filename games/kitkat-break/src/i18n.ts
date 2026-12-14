export type Lang = 'en' | 'es';
type L = Readonly<Record<Lang, string>>;

let lang: Lang = 'en';
const listeners = new Set<() => void>();

export const getLang = (): Lang => lang;

export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  document.documentElement.lang = next;
  listeners.forEach((f) => f());
}

export const onLangChange = (f: () => void): void => void listeners.add(f);

export function detectLang(): Lang {
  return (navigator.language ?? 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
}

const UI = {
  kicker: { en: 'Have a break, have a KitKat', es: 'Have a break, have a KitKat' },
  tagline: {
    en: 'Drag the bars onto the board. Fill a row or a column and it snaps. Tap a bar to break it in two.',
    es: 'Arrastra las barras al tablero. Completa una fila o columna y se parte. Toca una barra para partirla en dos.',
  },
  playTimed: { en: '2-minute break', es: 'Break de 2 minutos' },
  playEndless: { en: 'Endless', es: 'Sin fin' },
  best: { en: 'Best', es: 'Récord' },
  score: { en: 'Score', es: 'Puntos' },
  time: { en: 'Time', es: 'Tiempo' },
  breaks: { en: 'Breaks', es: 'Breaks' },
  hint: {
    en: 'Drag a bar onto the board · Tap a bar to break it',
    es: 'Arrastra una barra al tablero · Tócala para partirla',
  },
  tut1: { en: 'Drag the bar to fill the row', es: 'Arrastra la barra para completar la fila' },
  tut2: { en: 'Tap the bar to break it in two', es: 'Toca la barra para partirla en dos' },
  tut3: { en: 'Now fill the gap', es: 'Ahora completa el hueco' },
  tutDone: { en: 'You got it! Have a break', es: '¡Listo! Tómate un break' },
  noBreaks: { en: 'No breaks left', es: 'No te quedan breaks' },
  tooSmall: { en: 'Too small to snap', es: 'Muy pequeña para partir' },
  trayFull: { en: 'Place a bar first', es: 'Coloca una barra primero' },
  perfect: { en: 'Perfect break!', es: '¡Break perfecto!' },
  plusBreak: { en: '+1 break', es: '+1 break' },
  timeUp: { en: "Time's up!", es: '¡Se acabó el tiempo!' },
  stuck: { en: 'No more moves', es: 'Sin movimientos' },
  resTimed: { en: 'Your 2-minute break', es: 'Tu break de 2 minutos' },
  resEndless: { en: 'Endless', es: 'Sin fin' },
  newBest: { en: 'New best', es: 'Nuevo récord' },
  statLines: { en: 'Lines snapped', es: 'Líneas partidas' },
  statCombo: { en: 'Best combo', es: 'Mejor combo' },
  statBreaks: { en: 'Breaks used', es: 'Breaks usados' },
  again: { en: 'Play again', es: 'Jugar de nuevo' },
  share: { en: 'Share', es: 'Compartir' },
  copied: { en: 'Copied!', es: '¡Copiado!' },
  menu: { en: 'Menu', es: 'Menú' },
  back: { en: 'Back', es: 'Volver' },
  shareText: {
    en: 'I scored {n} on KitKat Break Time. Can you beat me?',
    es: 'Hice {n} puntos en KitKat Break Time. ¿Me superas?',
  },
  legal: {
    en: 'KitKat® is a registered trademark of Société des Produits Nestlé S.A.',
    es: 'KitKat® es una marca registrada de Société des Produits Nestlé S.A.',
  },
  soundOn: { en: 'Sound on', es: 'Sonido activado' },
  soundOff: { en: 'Sound off', es: 'Sonido desactivado' },
  langToggle: { en: 'Español', es: 'English' },
  stage: {
    en: 'Game board. Drag bars from the tray onto the board. Keys: 1 to 5 pick a bar, arrows move it, Enter places it, B breaks it.',
    es: 'Tablero. Arrastra barras de la bandeja al tablero. Teclas: 1 a 5 eligen una barra, flechas la mueven, Enter la coloca, B la parte.',
  },
} as const satisfies Record<string, L>;

export type UiKey = keyof typeof UI;
export const t = (key: UiKey): string => UI[key][lang];
