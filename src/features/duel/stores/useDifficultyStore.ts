import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DuelDifficulty } from '../timing';

interface DifficultyState {
  difficulty: DuelDifficulty;
  setDifficulty: (difficulty: DuelDifficulty) => void;
}

export const useDifficultyStore = create<DifficultyState>()(
  persist(
    (set) => ({
      difficulty: 'NORMAL',
      setDifficulty: (difficulty) => set({ difficulty }),
    }),
    { name: 'typeout-difficulty' }
  )
);
