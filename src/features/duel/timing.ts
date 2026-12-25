export type DuelDifficulty = 'EASY' | 'NORMAL' | 'HARD';

export const DIFFICULTIES: DuelDifficulty[] = ['EASY', 'NORMAL', 'HARD'];

interface Pace {
  /** Time to read the word before the first key, in milliseconds. */
  readMs: number;
  /** Typing speed that just beats the outlaw in round 1 (a word is 5 letters, as in the speed shown after a hit). */
  wpm: number;
  /** How much faster every later round asks for. */
  wpmPerRound: number;
}

const PACE: Record<DuelDifficulty, Pace> = {
  EASY: { readMs: 1200, wpm: 18, wpmPerRound: 3 },
  NORMAL: { readMs: 900, wpm: 30, wpmPerRound: 5 },
  HARD: { readMs: 700, wpm: 48, wpmPerRound: 8 },
};

/** How long the outlaw takes to draw: long words give more time, later rounds less per letter. */
export function getDrawMs(word: string, round: number, difficulty: DuelDifficulty) {
  const { readMs, wpm, wpmPerRound } = PACE[difficulty];
  const lettersPerMinute = (wpm + (round - 1) * wpmPerRound) * 5;
  return Math.round(readMs + (word.length / lettersPerMinute) * 60_000);
}
