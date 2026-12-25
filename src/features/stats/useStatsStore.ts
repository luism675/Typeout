import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Shorter words are over in a blink and would set speeds nobody could ever beat. */
export const RECORD_MIN_LETTERS = 5;

interface LetterCount {
  hits: number;
  misses: number;
}

interface Stats {
  /** Fastest word of a duel, in words per minute. */
  bestWpm: number;
  /** Most words in a row without a wrong key, in duels. */
  bestStreak: number;
  bestHordeScore: number;
  duelsWon: number;
  duelsLost: number;
  showdownsWon: number;
  showdownsLost: number;
  fatalities: number;
  /** By the letter that was asked for, in every mode. */
  letters: Record<string, LetterCount>;
}

interface StatsState extends Stats {
  recordLetter: (letter: string, correct: boolean) => void;
  /** Says whether an earlier speed record was beaten. */
  recordWord: (word: string, wpm: number, streak: number) => boolean;
  recordDuel: (won: boolean) => void;
  recordShowdown: (won: boolean, fatality: boolean) => void;
  recordHorde: (score: number) => void;
  clearStats: () => void;
}

const EMPTY: Stats = { bestWpm: 0, bestStreak: 0, bestHordeScore: 0, duelsWon: 0, duelsLost: 0, showdownsWon: 0, showdownsLost: 0, fatalities: 0, letters: {} };

export const useStatsStore = create<StatsState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      recordLetter: (letter, correct) => {
        const { hits, misses } = get().letters[letter] ?? { hits: 0, misses: 0 };
        const count = correct ? { hits: hits + 1, misses } : { hits, misses: misses + 1 };
        set({ letters: { ...get().letters, [letter]: count } });
      },
      recordWord: (word, wpm, streak) => {
        const { bestWpm, bestStreak } = get();
        const faster = word.length >= RECORD_MIN_LETTERS && wpm > bestWpm;
        set({ bestWpm: faster ? wpm : bestWpm, bestStreak: Math.max(bestStreak, streak) });
        return faster && bestWpm > 0;
      },
      recordDuel: (won) => set(won ? { duelsWon: get().duelsWon + 1 } : { duelsLost: get().duelsLost + 1 }),
      recordShowdown: (won, fatality) =>
        set({
          showdownsWon: get().showdownsWon + (won ? 1 : 0),
          showdownsLost: get().showdownsLost + (won ? 0 : 1),
          fatalities: get().fatalities + (fatality ? 1 : 0),
        }),
      recordHorde: (score) => set({ bestHordeScore: Math.max(get().bestHordeScore, score) }),
      clearStats: () => set(EMPTY),
    }),
    { name: 'typeout-stats' }
  )
);

/** Share of right keys, 0…100; null before the first one. */
export function getAccuracy(letters: Stats['letters']) {
  const counts = Object.values(letters);
  const hits = counts.reduce((sum, count) => sum + count.hits, 0);
  const total = counts.reduce((sum, count) => sum + count.hits + count.misses, 0);
  return total === 0 ? null : Math.round((hits / total) * 100);
}

export function getWorstLetters(letters: Stats['letters'], limit: number) {
  return Object.entries(letters)
    .filter(([, { misses }]) => misses > 0)
    .map(([letter, { hits, misses }]) => ({ letter, misses, rate: Math.round((misses / (hits + misses)) * 100) }))
    .sort((a, b) => b.misses - a.misses || b.rate - a.rate)
    .slice(0, limit);
}
