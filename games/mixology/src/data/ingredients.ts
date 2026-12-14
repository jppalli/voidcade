import type { L } from '../i18n';

export type BottleShape = 'tall' | 'campari' | 'wine' | 'carton' | 'soda' | 'small';

export type IngredientId =
  | 'campari'
  | 'gin'
  | 'sweetVermouth'
  | 'dryVermouth'
  | 'bourbon'
  | 'rum'
  | 'soda'
  | 'prosecco'
  | 'orangeJuice'
  | 'pineappleJuice'
  | 'limeJuice'
  | 'demerara'
  | 'aperol'
  | 'vodka'
  | 'tonic'
  | 'lemonJuice'
  | 'cranberry'
  | 'tequila';

export interface Ingredient {
  id: IngredientId;
  name: L;
  /** Liquid colour as seen in the glass. */
  color: string;
  /** How opaque the liquid looks (0.3 reads as clear, 1 as solid). Also weights colour mixing. */
  alpha: number;
  fizz: boolean;
  bottle: BottleShape;
  label: string;
  labelInk: string;
  cap: string;
}

const I = (x: Ingredient): Ingredient => x;

export const INGREDIENTS: Record<IngredientId, Ingredient> = {
  campari: I({
    id: 'campari',
    name: { en: 'Campari', es: 'Campari' },
    color: '#e0202c',
    alpha: 0.93,
    fizz: false,
    bottle: 'campari',
    label: '#c8102e',
    labelInk: '#fff4ea',
    cap: '#b50d22',
  }),
  gin: I({
    id: 'gin',
    name: { en: 'Gin', es: 'Gin' },
    color: '#cfe9ef',
    alpha: 0.34,
    fizz: false,
    bottle: 'tall',
    label: '#1f6f5e',
    labelInk: '#eaf7f2',
    cap: '#1b1b1b',
  }),
  sweetVermouth: I({
    id: 'sweetVermouth',
    name: { en: 'Sweet vermouth', es: 'Vermut rojo' },
    color: '#7a1a10',
    alpha: 0.94,
    fizz: false,
    bottle: 'wine',
    label: '#f2e6cf',
    labelInk: '#4a1a10',
    cap: '#5a1a12',
  }),
  dryVermouth: I({
    id: 'dryVermouth',
    name: { en: 'Dry vermouth', es: 'Vermut seco' },
    color: '#efe2a0',
    alpha: 0.6,
    fizz: false,
    bottle: 'wine',
    label: '#e3eddc',
    labelInk: '#2d4a2a',
    cap: '#c9b36a',
  }),
  bourbon: I({
    id: 'bourbon',
    name: { en: 'Bourbon', es: 'Bourbon' },
    color: '#c06a1c',
    alpha: 0.9,
    fizz: false,
    bottle: 'tall',
    label: '#f0dcb0',
    labelInk: '#4b2a0c',
    cap: '#2a1a0c',
  }),
  rum: I({
    id: 'rum',
    name: { en: 'Dark rum', es: 'Ron oscuro' },
    color: '#4a2410',
    alpha: 0.96,
    fizz: false,
    bottle: 'tall',
    label: '#1c1c1c',
    labelInk: '#e8c27a',
    cap: '#8a5a1a',
  }),
  soda: I({
    id: 'soda',
    name: { en: 'Soda water', es: 'Soda' },
    color: '#e6f5ff',
    alpha: 0.3,
    fizz: true,
    bottle: 'soda',
    label: '#2b6cb0',
    labelInk: '#ffffff',
    cap: '#2b6cb0',
  }),
  prosecco: I({
    id: 'prosecco',
    name: { en: 'Prosecco', es: 'Prosecco' },
    color: '#f0d878',
    alpha: 0.62,
    fizz: true,
    bottle: 'wine',
    label: '#f5f0e0',
    labelInk: '#6b5a1a',
    cap: '#d8b24a',
  }),
  orangeJuice: I({
    id: 'orangeJuice',
    name: { en: 'Orange juice', es: 'Jugo de naranja' },
    color: '#ff9d12',
    alpha: 0.97,
    fizz: false,
    bottle: 'carton',
    label: '#ff8a00',
    labelInk: '#fff6e0',
    cap: '#ffffff',
  }),
  pineappleJuice: I({
    id: 'pineappleJuice',
    name: { en: 'Pineapple juice', es: 'Jugo de ananá' },
    color: '#f6d04a',
    alpha: 0.95,
    fizz: false,
    bottle: 'carton',
    label: '#f2b705',
    labelInk: '#3d3000',
    cap: '#ffffff',
  }),
  limeJuice: I({
    id: 'limeJuice',
    name: { en: 'Lime juice', es: 'Jugo de lima' },
    color: '#c9e66a',
    alpha: 0.85,
    fizz: false,
    bottle: 'small',
    label: '#4f9a2a',
    labelInk: '#f4ffe0',
    cap: '#3d7a1f',
  }),
  demerara: I({
    id: 'demerara',
    name: { en: 'Demerara syrup', es: 'Almíbar demerara' },
    color: '#b9751f',
    alpha: 0.9,
    fizz: false,
    bottle: 'small',
    label: '#f2e2bf',
    labelInk: '#5b3510',
    cap: '#8a5a1a',
  }),
  aperol: I({
    id: 'aperol',
    name: { en: 'Aperol', es: 'Aperol' },
    color: '#ff6a1f',
    alpha: 0.9,
    fizz: false,
    bottle: 'campari',
    label: '#ff7a1a',
    labelInk: '#ffffff',
    cap: '#e05a10',
  }),
  vodka: I({
    id: 'vodka',
    name: { en: 'Vodka', es: 'Vodka' },
    color: '#e3eef3',
    alpha: 0.3,
    fizz: false,
    bottle: 'tall',
    label: '#2a4a7a',
    labelInk: '#eef4ff',
    cap: '#e8e8e8',
  }),
  tonic: I({
    id: 'tonic',
    name: { en: 'Tonic water', es: 'Agua tónica' },
    color: '#e9f4f8',
    alpha: 0.3,
    fizz: true,
    bottle: 'soda',
    label: '#3a8f7a',
    labelInk: '#ffffff',
    cap: '#3a8f7a',
  }),
  lemonJuice: I({
    id: 'lemonJuice',
    name: { en: 'Lemon juice', es: 'Jugo de limón' },
    color: '#f7ee8a',
    alpha: 0.8,
    fizz: false,
    bottle: 'small',
    label: '#f2d600',
    labelInk: '#3d3500',
    cap: '#c9b300',
  }),
  cranberry: I({
    id: 'cranberry',
    name: { en: 'Cranberry juice', es: 'Jugo de arándano' },
    color: '#b0143c',
    alpha: 0.95,
    fizz: false,
    bottle: 'carton',
    label: '#8c0f2e',
    labelInk: '#ffe9ee',
    cap: '#ffffff',
  }),
  tequila: I({
    id: 'tequila',
    name: { en: 'Tequila', es: 'Tequila' },
    color: '#e8d9a0',
    alpha: 0.4,
    fizz: false,
    bottle: 'tall',
    label: '#6a8f2a',
    labelInk: '#f6ffe0',
    cap: '#6a4a1a',
  }),
};

/** Bottles added to the shelf in "from memory" mode, picked per recipe from those it does not use. */
export const DECOYS: IngredientId[] = [
  'aperol',
  'dryVermouth',
  'vodka',
  'tonic',
  'lemonJuice',
  'cranberry',
  'tequila',
];
