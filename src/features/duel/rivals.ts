import type { SupportedLanguage } from './utils/dictionary';

/** COVER hides letters of the word; SWAP changes the word halfway through the draw. */
export type RivalTrick = 'COVER' | 'SWAP';

export interface Rival {
  id: string;
  name: string;
  /** The name of their Stand. */
  stand: string;
  /** What they say as they show it. */
  line: Record<SupportedLanguage, string>;
  /** What to expect from them, for the menu. */
  style: Record<SupportedLanguage, string>;
  tricks: RivalTrick[];
  /** Their time to draw, against the usual one: under 1 is faster. */
  drawScale: number;
  /** How they fare in a showdown: health, what an attack takes, and how long they need to get their breath back for one. */
  showdown: { hp: number; damage: number; restSeconds: number };
  colors: { shirt: string; shirtShade: string; cape: string; hat: string; hatShade: string };
  /** The colours their Stand burns in. */
  aura: { core: string; edge: string; spirit: string };
}

/** In the order they are met: beating one opens the way to the next. */
export const RIVALS: Rival[] = [
  {
    id: 'jack',
    name: 'Jack Calavera',
    stand: 'Dead Man’s Hand',
    line: { ES: '¡Ya cavé tu tumba, forastero!', EN: 'Your grave is already dug, stranger!' },
    style: { ES: 'Sin trucos, y algo lento de manos.', EN: 'No tricks, and a little slow on the draw.' },
    tricks: [],
    drawScale: 1.15,
    showdown: { hp: 130, damage: 12, restSeconds: 8.5 },
    colors: { shirt: '#e81e1e', shirtShade: '#ae1313', cape: '#482306', hat: '#8e5328', hatShade: '#723e17' },
    aura: { core: '#8ef6ff', edge: '#1763ff', spirit: '#9a3dff' },
  },
  {
    id: 'rayo',
    name: 'Rayo Ruiz',
    stand: 'Blue Norther',
    line: { ES: '¡Parpadea y ya perdiste!', EN: 'Blink and you have already lost!' },
    style: { ES: 'El más rápido: desenfunda antes que nadie.', EN: 'The fastest: draws before anyone else.' },
    tricks: [],
    drawScale: 0.8,
    showdown: { hp: 160, damage: 13, restSeconds: 5.5 },
    colors: { shirt: '#f2b61f', shirtShade: '#b87a12', cape: '#1f3f7a', hat: '#3b4c66', hatShade: '#28344a' },
    aura: { core: '#fffbd0', edge: '#ffb300', spirit: '#ffd21f' },
  },
  {
    id: 'niebla',
    name: 'Doña Niebla',
    stand: 'Smoke Veil',
    line: { ES: '¡No puedes escribir lo que no ves!', EN: 'You cannot type what you cannot see!' },
    style: { ES: 'Tapa letras: memoriza la palabra. Detener el tiempo las destapa.', EN: 'Covers letters: memorise the word. Stopping time uncovers them.' },
    tricks: ['COVER'],
    drawScale: 1.1,
    showdown: { hp: 210, damage: 16, restSeconds: 6.5 },
    colors: { shirt: '#8fb8bd', shirtShade: '#5a838c', cape: '#2d4650', hat: '#d3dcd9', hatShade: '#a3b1b0' },
    aura: { core: '#f2ffff', edge: '#4d9aa8', spirit: '#7fe0dc' },
  },
  {
    id: 'tahur',
    name: 'Tahúr Vega',
    stand: 'Marked Deck',
    line: { ES: '¡Esa carta nunca estuvo en tu mano!', EN: 'That card was never in your hand!' },
    style: { ES: 'Te cambia la palabra a mitad del duelo, si no la acabas antes.', EN: 'Switches the word mid-draw, unless you finish it first.' },
    tricks: ['SWAP'],
    drawScale: 1,
    showdown: { hp: 210, damage: 15, restSeconds: 6.3 },
    colors: { shirt: '#2f9e53', shirtShade: '#1c6b38', cape: '#5c1030', hat: '#2c2a33', hatShade: '#1c1a22' },
    aura: { core: '#d8ff9a', edge: '#0f8f3c', spirit: '#3dff7a' },
  },
  {
    id: 'enterrador',
    name: 'El Enterrador',
    stand: 'Last Rites',
    line: { ES: '¡Aquí termina tu historia!', EN: 'This is where your story ends!' },
    style: { ES: 'Tapa letras, cambia la palabra y es rápido.', EN: 'Covers letters, switches the word, and is fast.' },
    tricks: ['COVER', 'SWAP'],
    drawScale: 0.95,
    showdown: { hp: 245, damage: 16, restSeconds: 6 },
    colors: { shirt: '#5b3a86', shirtShade: '#3a2259', cape: '#121018', hat: '#26222e', hatShade: '#17141c' },
    aura: { core: '#ff9ad5', edge: '#a3003f', spirit: '#ff2e6e' },
  },
];

/** How much of the draw goes by before the word is switched. */
export const SWAP_AT = 0.45;

/** Which letters get covered: more every round, never the first one. */
export function pickCovered(word: string, round: number) {
  const places = Array.from({ length: word.length - 1 }, (_, i) => i + 1);
  const count = Math.round(places.length * (0.35 + round * 0.05));
  return places
    .map((place) => ({ place, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ place }) => place);
}
