import type { DuelDifficulty } from '@/features/duel/timing';
import { LONG_WORD, levelPower, type Weapon } from '@/features/loadout/weapons';

export const PLAYER_HEALTH = 100;
export const STAMINA = 100;
/** Letters it takes to load the weapon's skill and the Stand's ultimate. */
export const SKILL_LETTERS = 20;
export const ULTIMATE_LETTERS = 45;
/** What is left of a charge when its word was not finished in time. */
export const FAILED_CHARGE = 0.5;
/** Where the rival's stamina starts, and where it goes back to after an attack or a daze. */
export const REST_STAMINA = 30;
/** Out of stamina the rival can't fight back for a while, and everything hurts more. */
export const DAZE_SECONDS = 2.5;
export const DAZE_BONUS = 1.5;
/** How long the Stand takes the screen before its ultimate lands. */
export const ULTIMATE_SCENE_SECONDS = 1.3;
export const LOSER_GOLD = 15;
const FATALITY_BONUS = 1.5;

/** How fast the rival recovers stamina, and how well they pay, against NORMAL. */
const PRESSURE: Record<DuelDifficulty, number> = { EASY: 0.6, NORMAL: 1, HARD: 1.4 };

export const staminaPerSecond = (restSeconds: number, difficulty: DuelDifficulty) => (STAMINA / restSeconds) * PRESSURE[difficulty];

export function wordDamage(weapon: Weapon, level: number, letters: number, streak: number) {
  const combo = 1 + Math.min(10, Math.max(0, streak - 1)) * weapon.comboBonus;
  const long = letters >= LONG_WORD ? 1 + weapon.longBonus : 1;
  return letters * weapon.damage * levelPower(level) * combo * long;
}

export const prize = (rivalIndex: number, difficulty: DuelDifficulty, fatality: boolean) =>
  Math.round((60 + rivalIndex * 35) * PRESSURE[difficulty] * (fatality ? FATALITY_BONUS : 1));
