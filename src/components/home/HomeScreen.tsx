'use client';

import { Loadout } from '@/components/home/Loadout';
import { Settings } from '@/components/home/Settings';
import { Gold, SMALL_BUTTON, SoundToggle } from '@/components/stage/HudPieces';
import { Records } from '@/components/stage/Records';
import { useLoadoutStore } from '@/features/loadout/useLoadoutStore';
import { getWeapon } from '@/features/loadout/weapons';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import type { Text } from '@/features/showdown/strike';
import type { GameMode } from '@/features/stage/westernScene';
import { getStand } from '@/features/stand/stands';

export type PlayableMode = Exclude<GameMode, 'HOME'>;

const MODES: { id: PlayableMode; icon: string; name: string; about: Text }[] = [
  { id: 'SHOWDOWN', icon: '💀', name: 'Showdown', about: { ES: 'Vida, estamina, habilidades y fatality', EN: 'Health, stamina, abilities and a fatality' } },
  { id: 'DUEL', icon: '⚔️', name: 'Quickdraw', about: { ES: 'Una palabra, un disparo, cinco rondas', EN: 'One word, one shot, five rounds' } },
  { id: 'HORDE', icon: '🧟', name: 'Horde', about: { ES: 'Aguanta contra todos los que vengan', EN: 'Hold out against everyone who comes' } },
];

interface HomeScreenProps {
  mode: PlayableMode;
  onMode: (mode: PlayableMode) => void;
  onPlay: () => void;
  /** Whether the loadout is open. */
  equipping: boolean;
  onEquip: (open: boolean) => void;
}

/** The lobby: the player in the middle of the street, what they can change at the sides and the way into a game below. */
export function HomeScreen({ mode, onMode, onPlay, equipping, onEquip }: HomeScreenProps) {
  const language = useLanguageStore((s) => s.language);
  const { weaponId, standId, weapons } = useLoadoutStore();
  const spanish = language === 'ES';

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col justify-between gap-3 p-3 font-mono sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <h1 className="-rotate-2 border-4 border-black bg-[#FFD166] px-3 py-0.5 text-2xl font-black italic text-black shadow-[5px_5px_0px_0px_#000] sm:text-4xl">TYPEOUT</h1>
        <div className="pointer-events-auto flex gap-2">
          <Gold />
          <SoundToggle />
        </div>
      </header>

      {equipping ? (
        <Loadout onClose={() => onEquip(false)} />
      ) : (
        <>
          <nav className="rise flex w-36 flex-col gap-3 self-start sm:w-52" aria-label={spanish ? 'Menú' : 'Menu'}>
            <button onClick={() => onEquip(true)} className={`${SMALL_BUTTON} bg-[#FFD166]! py-3! text-left`}>
              🎒 {spanish ? 'Equipo' : 'Loadout'}
              <span className="mt-1 block text-[10px] normal-case leading-snug text-[#5a3414] sm:text-xs">
                {getWeapon(weaponId).name[language]} · {spanish ? 'Nv.' : 'Lv.'} {weapons[weaponId]}
                <br />
                {getStand(standId).name}
              </span>
            </button>
            <Records />
            <Settings />
          </nav>

          <div className="rise flex w-full flex-col items-stretch gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="pointer-events-auto grid grid-cols-3 gap-2 sm:gap-3 lg:w-[44rem]" role="group" aria-label={spanish ? 'Modo de juego' : 'Game mode'}>
              {MODES.map(({ id, icon, name, about }) => (
                <button
                  key={id}
                  onClick={() => onMode(id)}
                  aria-pressed={mode === id}
                  className={`flex cursor-pointer flex-col border-4 border-black p-2 text-left transition-all sm:p-3 ${
                    mode === id ? '-translate-y-1.5 bg-[#C84B31] text-white shadow-[5px_5px_0px_0px_#000]' : 'bg-[#FAF0CA] text-black hover:bg-white'
                  }`}
                >
                  <span className="text-xs font-black uppercase sm:text-lg"><span aria-hidden>{icon}</span> {name}</span>
                  <span className="mt-1 text-[10px] font-bold leading-snug sm:text-xs">{about[language]}</span>
                </button>
              ))}
            </div>
            <button
              onClick={onPlay}
              className="pointer-events-auto cursor-pointer border-4 border-black bg-[#2B9348] px-10 py-4 text-3xl font-black uppercase tracking-wider text-white shadow-[7px_7px_0px_0px_#000] transition-all hover:translate-0.5 hover:shadow-[4px_4px_0px_0px_#000] active:translate-1.5 active:shadow-none sm:py-5 sm:text-4xl"
            >
              {spanish ? 'Jugar' : 'Play'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
