'use client';

import { PANEL } from '@/components/stage/HudPieces';
import { RIVALS } from '@/features/duel/rivals';
import { getRival, isUnlocked, useRivalStore } from '@/features/duel/stores/useRivalStore';
import type { SupportedLanguage } from '@/features/duel/utils/dictionary';

/** Who to face next. Whoever is chosen shows up in the street behind. */
export function RivalPicker({ language }: { language: SupportedLanguage }) {
  const { rivalId, beaten, chooseRival } = useRivalStore();
  const chosen = getRival(rivalId);
  return (
    <div className={`${PANEL} flex flex-col gap-2 p-2.5 text-black sm:flex-row sm:items-center sm:gap-4 sm:p-3`}>
      <div className="flex justify-center gap-1.5" role="group" aria-label="Rival">
        {RIVALS.map((rival, i) => {
          const open = isUnlocked(rival.id, beaten);
          const won = beaten.includes(rival.id);
          return (
            <button
              key={rival.id}
              onClick={() => chooseRival(rival.id)}
              disabled={!open}
              aria-pressed={rival.id === chosen.id}
              aria-label={open ? `${rival.name}${won ? ', beaten' : ''}` : `Rival ${i + 1}, locked`}
              title={open ? rival.name : `Beat ${RIVALS[i - 1].name} first`}
              className={`relative h-11 w-11 border-3 border-black text-lg font-black text-white transition-all [text-shadow:1px_1px_0_#000,-1px_1px_0_#000,1px_-1px_0_#000,-1px_-1px_0_#000] ${
                rival.id === chosen.id ? '-translate-y-1 shadow-[3px_3px_0px_0px_#000] outline-3 outline-[#FFD166]' : ''
              } cursor-pointer disabled:cursor-not-allowed`}
              style={{ background: open ? `linear-gradient(${rival.colors.shirt} 62%, ${rival.colors.cape} 62%)` : '#8d8069' }}
            >
              {open ? i + 1 : '?'}
              {won && <span className="absolute -right-1.5 -top-2 border-2 border-black bg-[#2B9348] px-0.5 text-[10px] leading-tight">✓</span>}
            </button>
          );
        })}
      </div>
      <div className="min-w-0 text-center sm:text-left" aria-live="polite">
        <p className="text-sm font-black uppercase sm:text-base">
          {chosen.name} <span className="whitespace-nowrap text-[11px] text-[#7F4F24] sm:text-xs">『{chosen.stand}』</span>
        </p>
        <p className="text-[11px] font-bold leading-snug text-[#7F4F24] sm:text-xs">{chosen.style[language]}</p>
      </div>
    </div>
  );
}
