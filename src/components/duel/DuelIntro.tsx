'use client';

import { Kana } from '@/components/duel/Kana';
import { getRoundIntro } from '@/features/duel/intro';
import type { Rival } from '@/features/duel/rivals';
import type { SupportedLanguage } from '@/features/duel/utils/dictionary';

/** Where the kana hang: off to the sides, clear of the duelists' faces. */
const KANA_SPOTS = [
  { left: '5%', top: '14%', size: 15, tilt: -10 },
  { left: '15%', top: '33%', size: 11, tilt: -4 },
  { left: '4%', top: '50%', size: 13, tilt: -12 },
  { left: '84%', top: '13%', size: 13, tilt: 8 },
  { left: '76%', top: '31%', size: 10, tilt: 12 },
  { left: '86%', top: '47%', size: 16, tilt: 6 },
];

interface DuelIntroProps {
  round: number;
  maxRounds: number;
  rival: Rival;
  language: SupportedLanguage;
  onSkip: () => void;
}

/** What is written over the round's intro; the pictures themselves are staged in `features/stage/mangaStage.ts`. */
export function DuelIntro({ round, maxRounds, rival, language, onSkip }: DuelIntroProps) {
  const { shots, kana, line } = getRoundIntro(round);
  const cuts = shots.map((_, i) => shots.slice(0, i).reduce((sum, shot) => sum + shot.seconds, 0));

  // the match opens by introducing the rival, over the last shot
  const card = round === 1 ? cuts[cuts.length - 1] : null;

  return (
    <div className="pointer-events-auto absolute inset-0 cursor-pointer overflow-hidden" onClick={onSkip}>
      {cuts.map((at) => (
        <div key={at} className="cut-flash" style={{ animationDelay: `${at}s` }} />
      ))}

      {KANA_SPOTS.map(({ left, top, size, tilt }, i) => (
        <div key={left + top} className="kana absolute" style={{ left, top, height: `${size}vmin`, rotate: `${tilt}deg`, animationDelay: `${0.15 + i * 0.13}s` }}>
          <div className="kana-tremble h-full" style={{ animationDelay: `${-i * 0.07}s` }}>
            <Kana name={kana} />
          </div>
        </div>
      ))}

      <div
        className={`absolute inset-x-0 bottom-[10vh] flex flex-col items-center gap-3 px-4 text-center ${card === null ? '' : 'shown-for'}`}
        style={card === null ? undefined : { animationDuration: `${card}s` }}
      >
        <h2 className="round-title border-4 border-black bg-[#FFD166] px-6 py-1 text-4xl font-black italic text-black shadow-[7px_7px_0px_0px_#000] sm:text-6xl">
          {round === maxRounds ? 'FINAL ROUND' : `ROUND ${round}`}
        </h2>
        <p
          className="rise text-lg font-black text-white [text-shadow:2px_2px_0_#000,-2px_2px_0_#000,2px_-2px_0_#000,-2px_-2px_0_#000] sm:text-2xl"
          style={{ animationDelay: '2.05s' }}
        >
          {line[language]}
        </p>
      </div>

      {card !== null && (
        <div className="kana absolute inset-x-0 bottom-[9vh] flex flex-col items-center gap-2 px-4 text-center" style={{ animationDelay: `${card + 0.15}s` }}>
          <h3
            className="-rotate-2 border-4 border-black px-6 py-1 text-3xl font-black uppercase italic text-white shadow-[7px_7px_0px_0px_#000] [text-shadow:2px_2px_0_#000,-2px_2px_0_#000,2px_-2px_0_#000,-2px_-2px_0_#000] sm:text-6xl"
            style={{ backgroundColor: rival.colors.shirt }}
          >
            {rival.name}
          </h3>
          <p className="border-2 border-black bg-black px-3 py-0.5 text-sm font-black sm:text-lg" style={{ color: rival.aura.core }}>
            STAND 『{rival.stand}』
          </p>
          <p className="text-lg font-black text-white [text-shadow:2px_2px_0_#000,-2px_2px_0_#000,2px_-2px_0_#000,-2px_-2px_0_#000] sm:text-2xl">
            {rival.line[language]}
          </p>
        </div>
      )}

      <p className="absolute bottom-[1.6vh] left-4 text-[11px] font-black text-white/70 sm:text-xs">CLICK OR [SPACE] TO SKIP</p>
    </div>
  );
}
