import type { Ability, Text } from '@/features/showdown/strike';

export type WeaponId = 'revolver' | 'twins' | 'knives' | 'shotgun' | 'rifle' | 'dynamite';

export interface Weapon {
  id: WeaponId;
  name: Text;
  /** Its good and its bad side, for the menu. */
  about: Text;
  /** 0 is what everybody starts with. */
  price: number;
  /** Damage of every letter, dealt once the word is finished. */
  damage: number;
  /** Stamina taken by every right letter, on the spot. */
  drain: number;
  /** How long a wrong key locks the hands, in milliseconds. */
  jamMs: number;
  /** Added to the bearer's health. */
  health: number;
  /** Extra damage for every word in a row without a mistake, up to ten. */
  comboBonus: number;
  /** Extra damage of words of `LONG_WORD` letters or more. */
  longBonus: number;
  /** Thrown rather than fired. */
  thrown: boolean;
  skill: Ability;
}

export const LONG_WORD = 7;
export const MAX_LEVEL = 5;
/** What each level adds to the damage of the weapon and its skill. */
const LEVEL_BONUS = 0.12;

export const WEAPONS: Weapon[] = [
  {
    id: 'revolver',
    name: { ES: 'Revólver', EN: 'Revolver' },
    about: { ES: 'Equilibrado: sin trucos ni sorpresas.', EN: 'Balanced: no tricks, no surprises.' },
    price: 0, damage: 1.6, drain: 2.5, jamMs: 250, health: 0, comboBonus: 0.02, longBonus: 0, thrown: false,
    skill: {
      name: { ES: 'Ráfaga', EN: 'Fanning' },
      about: { ES: 'Vacía el tambor: seis tiros seguidos.', EN: 'Empties the cylinder: six shots in a row.' },
      word: { ES: 'RAFAGA', EN: 'FANNING' },
      strike: { hits: 6, damage: 30, drain: 20 },
    },
  },
  {
    id: 'twins',
    name: { ES: 'Pistolas gemelas', EN: 'Twin Pistols' },
    about: { ES: 'Cansan mucho al rival, pero pegan flojo.', EN: 'Wear the rival out fast, but hit softly.' },
    price: 120, damage: 1.3, drain: 3.3, jamMs: 250, health: 0, comboBonus: 0.02, longBonus: 0, thrown: false,
    skill: {
      name: { ES: 'Tormenta', EN: 'Lead Storm' },
      about: { ES: 'Ocho tiros que le quitan media estamina.', EN: 'Eight shots that take nearly half the stamina.' },
      word: { ES: 'TORMENTA', EN: 'LEADSTORM' },
      strike: { hits: 8, damage: 32, drain: 45 },
    },
  },
  {
    id: 'knives',
    name: { ES: 'Cuchillos', EN: 'Throwing Knives' },
    about: { ES: 'Cada palabra sin fallos pega más. Empiezan débiles.', EN: 'Every clean word in a row hits harder. Weak at first.' },
    price: 150, damage: 1.2, drain: 2.6, jamMs: 120, health: 0, comboBonus: 0.08, longBonus: 0, thrown: true,
    skill: {
      name: { ES: 'Desangrar', EN: 'Bleed Out' },
      about: { ES: 'Cinco cuchillos que dejan una herida abierta.', EN: 'Five knives that leave an open wound.' },
      word: { ES: 'DESANGRAR', EN: 'BLEEDOUT' },
      strike: { hits: 5, damage: 14, drain: 10, wound: { damage: 30, seconds: 6 } },
    },
  },
  {
    id: 'shotgun',
    name: { ES: 'Escopeta', EN: 'Shotgun' },
    about: { ES: 'Pega muy fuerte, pero si fallas se atasca el doble.', EN: 'Hits very hard, but a wrong key jams it twice as long.' },
    price: 220, damage: 2.2, drain: 3, jamMs: 550, health: 0, comboBonus: 0, longBonus: 0, thrown: false,
    skill: {
      name: { ES: 'Perdigonada', EN: 'Buckshot' },
      about: { ES: 'Lo deja sin estamina y aturdido.', EN: 'Leaves the rival out of stamina and dazed.' },
      word: { ES: 'PERDIGONADA', EN: 'BUCKSHOT' },
      strike: { hits: 1, damage: 28, drain: 100 },
    },
  },
  {
    id: 'rifle',
    name: { ES: 'Rifle', EN: 'Rifle' },
    about: { ES: 'Las palabras largas pegan un 60% más. Cansa poco al rival.', EN: 'Long words hit 60% harder. Tires the rival little.' },
    price: 280, damage: 1.5, drain: 2.4, jamMs: 300, health: 0, comboBonus: 0.02, longBonus: 0.6, thrown: false,
    skill: {
      name: { ES: 'Puntería', EN: 'Dead Eye' },
      about: { ES: 'Un solo tiro, justo donde duele.', EN: 'A single shot, right where it hurts.' },
      word: { ES: 'PUNTERIA', EN: 'DEADEYE' },
      strike: { hits: 1, damage: 50, drain: 15 },
    },
  },
  {
    id: 'dynamite',
    name: { ES: 'Dinamita', EN: 'Dynamite' },
    about: { ES: 'La que más daño hace. Llevarla encima cuesta 20 de vida.', EN: 'The most damage of all. Carrying it costs 20 health.' },
    price: 350, damage: 2.5, drain: 3.6, jamMs: 450, health: -20, comboBonus: 0, longBonus: 0, thrown: true,
    skill: {
      name: { ES: 'Explosión', EN: 'Kaboom' },
      about: { ES: 'Todo el paquete, de una vez.', EN: 'The whole bundle at once.' },
      word: { ES: 'EXPLOSION', EN: 'KABOOM' },
      strike: { hits: 1, damage: 42, drain: 45 },
    },
  },
];

export const getWeapon = (id: string): Weapon => WEAPONS.find((weapon) => weapon.id === id) ?? WEAPONS[0];

export const levelPower = (level: number) => 1 + (level - 1) * LEVEL_BONUS;

/** What it costs to go from `level` to the next. */
export const upgradePrice = (level: number) => 50 * level;
