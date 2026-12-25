import type { SupportedLanguage } from '@/features/duel/utils/dictionary';

export type Text = Record<SupportedLanguage, string>;

/** What an ability does to the rival, and to whoever uses it. */
export interface Strike {
  /** Blows it is dealt in. For show: `damage` is what they do together. */
  hits: number;
  damage: number;
  /** Stamina taken from the rival, out of 100. */
  drain: number;
  /** Damage that keeps coming afterwards. */
  wound?: { damage: number; seconds: number };
  heal?: number;
  /** Seconds the rival spends stopped in time. */
  freeze?: number;
}

export interface Ability {
  name: Text;
  about: Text;
  /** What has to be typed to let it out: no spaces nor accents, like every word in the game. */
  word: Text;
  strike: Strike;
}
