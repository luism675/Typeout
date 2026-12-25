import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface WordPackState {
  /** Mixes programming words in with the western ones, in both game modes. */
  programming: boolean;
  toggleProgramming: () => void;
}

export const useWordPackStore = create<WordPackState>()(
  persist(
    (set) => ({
      programming: false,
      toggleProgramming: () => set((state) => ({ programming: !state.programming })),
    }),
    { name: 'typeout-word-packs' }
  )
);
