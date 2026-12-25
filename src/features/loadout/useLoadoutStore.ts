import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getStand, STANDS, type StandId } from '@/features/stand/stands';
import { getWeapon, MAX_LEVEL, upgradePrice, WEAPONS, type WeaponId } from './weapons';

interface LoadoutState {
  gold: number;
  weaponId: WeaponId;
  standId: StandId;
  /** Level of every weapon owned, from 1. */
  weapons: Partial<Record<WeaponId, number>>;
  stands: StandId[];
  /** What is being looked at in the loadout, owned or not. The player tries it on in the menu only, and it is never saved. */
  trying: { weaponId?: WeaponId; standId?: StandId };
  tryOn: (trying: LoadoutState['trying']) => void;
  earn: (gold: number) => void;
  /** Takes the weapon in hand, paying for it first if it is new. Nothing happens when there isn't enough gold. */
  takeWeapon: (id: WeaponId) => void;
  upgradeWeapon: (id: WeaponId) => void;
  takeStand: (id: StandId) => void;
}

export const useLoadoutStore = create<LoadoutState>()(
  persist(
    (set, get) => ({
      gold: 0,
      weaponId: WEAPONS[0].id,
      standId: STANDS[0].id,
      weapons: { [WEAPONS[0].id]: 1 },
      stands: [STANDS[0].id],
      trying: {},
      tryOn: (trying) => set({ trying }),
      earn: (gold) => set({ gold: get().gold + gold }),
      takeWeapon: (id) => {
        const { gold, weapons } = get();
        if (weapons[id]) return set({ weaponId: id });
        const { price } = getWeapon(id);
        if (gold >= price) set({ gold: gold - price, weapons: { ...weapons, [id]: 1 }, weaponId: id });
      },
      upgradeWeapon: (id) => {
        const { gold, weapons } = get();
        const level = weapons[id];
        if (!level || level >= MAX_LEVEL || gold < upgradePrice(level)) return;
        set({ gold: gold - upgradePrice(level), weapons: { ...weapons, [id]: level + 1 } });
      },
      takeStand: (id) => {
        const { gold, stands } = get();
        if (stands.includes(id)) return set({ standId: id });
        const { price } = getStand(id);
        if (gold >= price) set({ gold: gold - price, stands: [...stands, id], standId: id });
      },
    }),
    {
      name: 'typeout-loadout',
      partialize: ({ gold, weaponId, standId, weapons, stands }) => ({ gold, weaponId, standId, weapons, stands }),
    }
  )
);
