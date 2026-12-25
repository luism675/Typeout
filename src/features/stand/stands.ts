import type { Ability, Text } from '@/features/showdown/strike';

export type StandId = 'star' | 'sun' | 'moon' | 'thunder';

export interface PlayerStand {
  id: StandId;
  name: string;
  price: number;
  ultimate: Ability;
  /** The word that finishes a beaten rival, and what is shouted over it. */
  fatality: { word: Text; cry: Text };
  aura: { core: string; edge: string; spirit: string };
  /** What it wears; the first one keeps the player's own clothes. */
  colors?: { shirt: string; shirtShade: string; trousers: string; trousersShade: string; hat: string; hatShade: string };
}

export const STANDS: PlayerStand[] = [
  {
    id: 'star',
    name: 'Star Platinum',
    price: 0,
    ultimate: {
      name: { ES: 'Detener el tiempo', EN: 'Time Stop' },
      about: { ES: 'El rival se congela 5 segundos mientras tú sigues disparando.', EN: 'The rival freezes for 5 seconds while you keep shooting.' },
      word: { ES: 'DETENTE', EN: 'TIMESTOP' },
      strike: { hits: 10, damage: 30, drain: 0, freeze: 5 },
    },
    fatality: { word: { ES: 'ORAORAORA', EN: 'ORAORAORA' }, cry: { ES: 'ORA ORA ORA!', EN: 'ORA ORA ORA!' } },
    aura: { core: '#ff9a2e', edge: '#e0203f', spirit: '#ffc531' },
  },
  {
    id: 'sun',
    name: 'Crimson Sun',
    price: 300,
    ultimate: {
      name: { ES: 'Infierno', EN: 'Inferno' },
      about: { ES: 'Lo prende fuego: 60 de daño en 6 segundos.', EN: 'Sets the rival on fire: 60 damage over 6 seconds.' },
      word: { ES: 'INFIERNO', EN: 'INFERNO' },
      strike: { hits: 4, damage: 15, drain: 15, wound: { damage: 60, seconds: 6 } },
    },
    fatality: { word: { ES: 'INCINERADO', EN: 'INCINERATE' }, cry: { ES: '¡HECHO CENIZAS!', EN: 'BURNT TO ASHES!' } },
    aura: { core: '#fff08a', edge: '#ff2a00', spirit: '#ff4d1a' },
    colors: { shirt: '#ff7a2e', shirtShade: '#c23a12', trousers: '#6b1414', trousersShade: '#450b0b', hat: '#ffcf4a', hatShade: '#d98a1e' },
  },
  {
    id: 'moon',
    name: 'Pale Moon',
    price: 300,
    ultimate: {
      name: { ES: 'Renacer', EN: 'Rebirth' },
      about: { ES: 'Te devuelve 45 de vida y agota al rival.', EN: 'Gives you 45 health back and tires the rival.' },
      word: { ES: 'RENACER', EN: 'REBIRTH' },
      strike: { hits: 3, damage: 20, drain: 40, heal: 45 },
    },
    fatality: { word: { ES: 'DESCANSAENPAZ', EN: 'RESTINPEACE' }, cry: { ES: '¡DESCANSA EN PAZ!', EN: 'REST IN PEACE!' } },
    aura: { core: '#f4fbff', edge: '#5b7cff', spirit: '#a8c8ff' },
    colors: { shirt: '#e8eefc', shirtShade: '#a9b7dc', trousers: '#4a4f8c', trousersShade: '#30346a', hat: '#c9d4f5', hatShade: '#8f9dd0' },
  },
  {
    id: 'thunder',
    name: 'Thunderhead',
    price: 400,
    ultimate: {
      name: { ES: 'Relámpago', EN: 'Lightning' },
      about: { ES: '45 de daño y lo deja aturdido, sin estamina.', EN: '45 damage, and leaves the rival dazed with no stamina.' },
      word: { ES: 'RELAMPAGO', EN: 'LIGHTNING' },
      strike: { hits: 3, damage: 45, drain: 100 },
    },
    fatality: { word: { ES: 'ELECTROCUTADO', EN: 'ELECTROCUTE' }, cry: { ES: '¡FULMINADO!', EN: 'STRUCK DOWN!' } },
    aura: { core: '#f6ff9a', edge: '#7a2bff', spirit: '#b04dff' },
    colors: { shirt: '#8b3dff', shirtShade: '#5a1fb8', trousers: '#2a2150', trousersShade: '#191336', hat: '#ffe94a', hatShade: '#cfae1e' },
  },
];

export const getStand = (id: string): PlayerStand => STANDS.find((stand) => stand.id === id) ?? STANDS[0];
