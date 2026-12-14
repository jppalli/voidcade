import type { L } from '../i18n';
import type { GlassKind } from '../game/glass';
import type { IngredientId } from './ingredients';

export type GarnishKind = 'orange-slice' | 'orange-peel' | 'pineapple';
export type IceKind = 'none' | 'cubes' | 'big';

export interface Step {
  ing: IngredientId;
  ml: number;
}

export interface Recipe {
  id: string;
  name: L;
  glass: GlassKind;
  ice: IceKind;
  garnish: GarnishKind;
  steps: Step[];
  tagline: L;
  method: L;
  fact: L;
}

export const totalMl = (r: Recipe): number => r.steps.reduce((a, s) => a + s.ml, 0);

/** Brim-full volume of the glass for this recipe: the drink plus headroom for mistakes. */
export const capacityMl = (r: Recipe): number => Math.round(totalMl(r) * 1.3);

// Quantities follow the IBA official recipes where one exists (Americano, Negroni, Boulevardier,
// Garibaldi, Jungle Bird). Campari Soda, Sbagliato and Campari Spritz use the usual house ratios.
export const RECIPES: Recipe[] = [
  {
    id: 'campari-soda',
    name: { en: 'Campari Soda', es: 'Campari Soda' },
    glass: 'highball',
    ice: 'cubes',
    garnish: 'orange-slice',
    steps: [
      { ing: 'campari', ml: 50 },
      { ing: 'soda', ml: 100 },
    ],
    tagline: { en: 'Two ingredients. The easy first sip.', es: 'Dos ingredientes. El primer trago fácil.' },
    method: {
      en: 'Pour Campari over ice, top with soda water. Garnish with an orange slice.',
      es: 'Sirve el Campari sobre hielo y completa con soda. Decora con una rodaja de naranja.',
    },
    fact: {
      en: 'Campari Soda has been sold ready-mixed in a tiny 98 ml bottle since 1932, shaped by the futurist artist Fortunato Depero.',
      es: 'Campari Soda se vende ya mezclado en una botellita de 98 ml desde 1932, diseñada por el artista futurista Fortunato Depero.',
    },
  },
  {
    id: 'negroni',
    name: { en: 'Negroni', es: 'Negroni' },
    glass: 'rocks',
    ice: 'big',
    garnish: 'orange-slice',
    steps: [
      { ing: 'gin', ml: 30 },
      { ing: 'campari', ml: 30 },
      { ing: 'sweetVermouth', ml: 30 },
    ],
    tagline: { en: 'Equal parts. The one everybody knows.', es: 'Partes iguales. El que todos conocen.' },
    method: {
      en: 'Build in a rocks glass over ice and stir gently. Garnish with an orange slice.',
      es: 'Prepara en un vaso corto con hielo y revuelve suave. Decora con una rodaja de naranja.',
    },
    fact: {
      en: 'The story goes that in Florence, around 1919, Count Camillo Negroni asked for his Americano with gin instead of soda.',
      es: 'Cuenta la historia que en Florencia, hacia 1919, el conde Camillo Negroni pidió su Americano con gin en lugar de soda.',
    },
  },
  {
    id: 'americano',
    name: { en: 'Americano', es: 'Americano' },
    glass: 'rocks',
    ice: 'cubes',
    garnish: 'orange-slice',
    steps: [
      { ing: 'campari', ml: 30 },
      { ing: 'sweetVermouth', ml: 30 },
      { ing: 'soda', ml: 10 },
    ],
    tagline: { en: 'Light, bitter and a splash of soda.', es: 'Ligero, amargo y un chorrito de soda.' },
    method: {
      en: 'Build in a rocks glass over ice, add a splash of soda water and stir gently.',
      es: 'Prepara en un vaso corto con hielo, agrega un chorrito de soda y revuelve suave.',
    },
    fact: {
      en: 'It began as the Milano-Torino: Campari from Milan, vermouth from Turin. Soda made it the Americano.',
      es: 'Nació como el Milano-Torino: Campari de Milán, vermut de Turín. La soda lo convirtió en el Americano.',
    },
  },
  {
    id: 'sbagliato',
    name: { en: 'Negroni Sbagliato', es: 'Negroni Sbagliato' },
    glass: 'rocks',
    ice: 'big',
    garnish: 'orange-slice',
    steps: [
      { ing: 'campari', ml: 30 },
      { ing: 'sweetVermouth', ml: 30 },
      { ing: 'prosecco', ml: 60 },
    ],
    tagline: { en: 'The "mistaken" Negroni, with bubbles.', es: 'El Negroni "equivocado", con burbujas.' },
    method: {
      en: 'Pour Campari and vermouth over ice, top with prosecco. Garnish with an orange slice.',
      es: 'Sirve Campari y vermut sobre hielo y completa con prosecco. Decora con una rodaja de naranja.',
    },
    fact: {
      en: '"Sbagliato" means mistaken. The tale is that a Milan bartender grabbed prosecco instead of gin and a classic was born.',
      es: '"Sbagliato" significa equivocado. Cuentan que un bartender de Milán agarró prosecco en vez de gin y nació un clásico.',
    },
  },
  {
    id: 'boulevardier',
    name: { en: 'Boulevardier', es: 'Boulevardier' },
    glass: 'coupe',
    ice: 'none',
    garnish: 'orange-peel',
    steps: [
      { ing: 'bourbon', ml: 45 },
      { ing: 'campari', ml: 30 },
      { ing: 'sweetVermouth', ml: 30 },
    ],
    tagline: { en: 'A Negroni that moved to Paris and took up whiskey.', es: 'Un Negroni que se mudó a París y se pasó al whiskey.' },
    method: {
      en: 'Stir with ice, strain into a chilled coupe. Garnish with an orange zest.',
      es: 'Revuelve con hielo y cuela en una copa coupe fría. Decora con cáscara de naranja.',
    },
    fact: {
      en: 'Named after a 1920s Paris magazine, The Boulevardier, run by the American writer Erskine Gwynne.',
      es: 'Su nombre viene de una revista parisina de los años 20, The Boulevardier, dirigida por el escritor estadounidense Erskine Gwynne.',
    },
  },
  {
    id: 'garibaldi',
    name: { en: 'Garibaldi', es: 'Garibaldi' },
    glass: 'highball',
    ice: 'cubes',
    garnish: 'orange-slice',
    steps: [
      { ing: 'campari', ml: 45 },
      { ing: 'orangeJuice', ml: 150 },
    ],
    tagline: { en: 'Just Campari and orange juice. Tall and sunny.', es: 'Solo Campari y jugo de naranja. Largo y soleado.' },
    method: {
      en: 'Build in a highball glass over ice. Garnish with an orange wedge.',
      es: 'Prepara en un vaso largo con hielo. Decora con un gajo de naranja.',
    },
    fact: {
      en: 'Said to honour Giuseppe Garibaldi: red Campari for his red shirts, orange juice for the oranges of Sicily.',
      es: 'Dicen que homenajea a Giuseppe Garibaldi: el Campari rojo por sus camisas rojas, el jugo por las naranjas de Sicilia.',
    },
  },
  {
    id: 'campari-spritz',
    name: { en: 'Campari Spritz', es: 'Campari Spritz' },
    glass: 'wine',
    ice: 'cubes',
    garnish: 'orange-slice',
    steps: [
      { ing: 'prosecco', ml: 60 },
      { ing: 'campari', ml: 40 },
      { ing: 'soda', ml: 20 },
    ],
    tagline: { en: '3 prosecco, 2 Campari, 1 soda.', es: '3 de prosecco, 2 de Campari, 1 de soda.' },
    method: {
      en: 'Build in a wine glass over ice: prosecco, Campari, then a splash of soda. Garnish with an orange slice.',
      es: 'Prepara en una copa de vino con hielo: prosecco, Campari y un chorrito de soda. Decora con una rodaja de naranja.',
    },
    fact: {
      en: 'Spritz comes from the German "spritzen", to splash. Austrian soldiers in the Veneto lengthened strong local wine with water.',
      es: 'Spritz viene del alemán "spritzen", salpicar. Soldados austríacos en el Véneto alargaban con agua el vino local fuerte.',
    },
  },
  {
    id: 'jungle-bird',
    name: { en: 'Jungle Bird', es: 'Jungle Bird' },
    glass: 'rocks',
    ice: 'cubes',
    garnish: 'pineapple',
    steps: [
      { ing: 'rum', ml: 45 },
      { ing: 'campari', ml: 22.5 },
      { ing: 'pineappleJuice', ml: 45 },
      { ing: 'limeJuice', ml: 15 },
      { ing: 'demerara', ml: 15 },
    ],
    tagline: { en: 'A tiki classic with a bitter streak.', es: 'Un clásico tiki con un toque amargo.' },
    method: {
      en: 'Shake with ice, strain into a rocks glass over fresh ice. Garnish with a pineapple wedge.',
      es: 'Agita con hielo y cuela en un vaso corto con hielo nuevo. Decora con un gajo de ananá.',
    },
    fact: {
      en: 'Created in 1978 at the Aviary Bar of the Kuala Lumpur Hilton. It is one of the few tiki drinks built on Campari.',
      es: 'Creado en 1978 en el Aviary Bar del Hilton de Kuala Lumpur. Es de los pocos tragos tiki con base de Campari.',
    },
  },
];

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
