import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RIVALS, type Rival } from '../rivals';

interface RivalState {
  rivalId: string;
  /** Ids of the rivals beaten at least once. */
  beaten: string[];
  /** Ignored for a rival who is still locked. */
  chooseRival: (id: string) => void;
  markBeaten: (id: string) => void;
}

export const useRivalStore = create<RivalState>()(
  persist(
    (set, get) => ({
      rivalId: RIVALS[0].id,
      beaten: [],
      chooseRival: (id) => {
        if (isUnlocked(id, get().beaten)) set({ rivalId: id });
      },
      markBeaten: (id) => {
        if (!get().beaten.includes(id)) set({ beaten: [...get().beaten, id] });
      },
    }),
    { name: 'typeout-rivals' }
  )
);

export const getRival = (id: string): Rival => RIVALS.find((rival) => rival.id === id) ?? RIVALS[0];

export const getNextRival = (id: string): Rival | undefined => RIVALS[RIVALS.findIndex((rival) => rival.id === id) + 1];

/** The first one is always there; the rest wait for the one before to fall. */
export function isUnlocked(id: string, beaten: string[]) {
  const index = RIVALS.findIndex((rival) => rival.id === id);
  return index === 0 || (index > 0 && beaten.includes(RIVALS[index - 1].id));
}
