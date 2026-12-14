// Tiny two-language layer (English / Spanish). Strings live next to the code that uses them.
export type Lang = 'en' | 'es';
export type L = Readonly<Record<Lang, string>>;

let lang: Lang = 'en';
const listeners = new Set<() => void>();

export function getLang(): Lang {
  return lang;
}

export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  listeners.forEach((f) => f());
}

export function onLangChange(f: () => void): void {
  listeners.add(f);
}

export function detectLang(): Lang {
  const n = typeof navigator !== 'undefined' ? (navigator.language ?? 'en') : 'en';
  return n.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const pick = (l: L): string => l[lang];

const UI = {
  tagline: {
    en: 'Pour the Campari classics to the line. Nail every measure and earn your stars.',
    es: 'Sirve los clásicos de Campari hasta la línea. Clava cada medida y gana tus estrellas.',
  },
  homeKicker: { en: 'The red bitter since 1860', es: 'El bitter rojo desde 1860' },
  play: { en: 'Play', es: 'Jugar' },
  choose: { en: 'Choose your cocktail', es: 'Elige tu cóctel' },
  back: { en: 'Back', es: 'Volver' },
  modeGuided: { en: 'Guided', es: 'Guiado' },
  modeMemory: { en: 'From memory', es: 'De memoria' },
  modeGuidedHint: { en: 'Target lines and ml to follow.', es: 'Con líneas y ml para seguir.' },
  modeMemoryHint: {
    en: 'Recipe hidden, decoy bottles on the shelf.',
    es: 'Receta oculta y botellas de más en el estante.',
  },
  serve: { en: 'Serve', es: 'Servir' },
  startOver: { en: 'Start over', es: 'Reiniciar' },
  peek: { en: 'Peek at recipe', es: 'Ver receta' },
  hintHold: {
    en: 'Hold a bottle to pour. A tap gives a drop.',
    es: 'Mantén una botella para servir. Un toque da una gota.',
  },
  hintMemory: { en: 'Make it from memory. Hold a bottle to pour.', es: 'Prepáralo de memoria. Mantén una botella para servir.' },
  memorize: { en: 'Memorize the recipe', es: 'Memoriza la receta' },
  ready: { en: 'Ready', es: 'Listo' },
  close: { en: 'Close', es: 'Cerrar' },
  accuracy: { en: 'accuracy', es: 'de precisión' },
  next: { en: 'Next cocktail', es: 'Siguiente trago' },
  again: { en: 'Try again', es: 'Reintentar' },
  menu: { en: 'Menu', es: 'Menú' },
  perfect: { en: 'Perfect', es: 'Perfecto' },
  close_: { en: 'Close', es: 'Cerca' },
  off: { en: 'Off', es: 'Lejos' },
  missing: { en: 'Missing', es: 'Faltó' },
  notInRecipe: { en: 'Not in the recipe', es: 'No va en la receta' },
  title3: { en: 'Perfectly made!', es: '¡Hecho a la perfección!' },
  title2: { en: 'Nicely done', es: 'Bien hecho' },
  title1: { en: 'Drinkable', es: 'Tomable' },
  title0: { en: 'Undrinkable', es: 'Imposible de tomar' },
  peekedNote: { en: 'Peeking caps you at 2 stars.', es: 'Mirar la receta limita a 2 estrellas.' },
  full: { en: 'The glass is full', es: 'El vaso está lleno' },
  over: { en: 'Too much', es: 'Te pasaste' },
  perfectPour: { en: 'Perfect!', es: '¡Perfecto!' },
  soundOn: { en: 'Sound on', es: 'Sonido activado' },
  soundOff: { en: 'Sound off', es: 'Sonido desactivado' },
  langToggle: { en: 'Español', es: 'English' },
  disclaimer: {
    en: 'Drink responsibly. Not for sale to persons under 18.',
    es: 'Beber con moderación. Prohibida su venta a menores de 18 años.',
  },
  stageLabel: {
    en: 'Bar scene. Hold a bottle to pour, or use arrow keys to choose a bottle and Space to pour.',
    es: 'Barra. Mantén una botella para servir, o usa las flechas para elegir y Espacio para servir.',
  },
  bestGuided: { en: 'Guided', es: 'Guiado' },
  bestMemory: { en: 'Memory', es: 'Memoria' },
  ml: { en: 'ml', es: 'ml' },
  stars: { en: 'stars', es: 'estrellas' },
  steps: { en: 'Ingredients', es: 'Ingredientes' },
  method: { en: 'Method', es: 'Preparación' },
  didYouKnow: { en: 'Did you know?', es: '¿Sabías que…?' },
  poured: { en: 'Poured', es: 'Servido' },
  target: { en: 'Target', es: 'Objetivo' },
  order: { en: 'Order', es: 'Pedido' },
  holdBubble: { en: 'HOLD', es: 'MANTÉN' },
  rank: { en: 'Rank', es: 'Rango' },
  hidden: { en: 'Recipe hidden. Trust your memory.', es: 'Receta oculta. Confía en tu memoria.' },
  newBest: { en: 'New best', es: 'Nuevo récord' },
  toRank: { en: 'to', es: 'para' },
} as const satisfies Record<string, L>;

export type UiKey = keyof typeof UI;

export function t(key: UiKey): string {
  return UI[key][lang];
}
