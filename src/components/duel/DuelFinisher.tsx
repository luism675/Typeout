'use client';

import { Kana } from '@/components/duel/Kana';
import { FINISHER } from '@/features/duel/finisher';

/** Where each オラ lands, in the order they are shouted: around the beating, never on top of it. */
const CRIES = [
  { left: '5%', top: '12%', size: 15, tilt: -12 },
  { left: '72%', top: '10%', size: 17, tilt: 9 },
  { left: '3%', top: '58%', size: 18, tilt: -7 },
  { left: '74%', top: '60%', size: 15, tilt: 12 },
  { left: '2%', top: '35%', size: 13, tilt: 6 },
  { left: '78%', top: '36%', size: 14, tilt: -8 },
];

interface DuelFinisherProps {
  winner: 'PLAYER' | 'OPPONENT';
  /** What is shouted over the beating, and whether オラ flies around it: only one Stand says that. */
  cry?: string;
  rush?: boolean;
  onSkip: () => void;
}

/** What is written over the deciding shot; the pictures themselves are staged in `features/stage`. */
export function DuelFinisher({ winner, cry = 'ORA ORA ORA!', rush: ora = true, onSkip }: DuelFinisherProps) {
  const { freeze, rush } = FINISHER.PLAYER;
  return (
    <div className="pointer-events-auto absolute inset-0 cursor-pointer overflow-hidden" onClick={onSkip}>
      {winner === 'PLAYER' ? (
        <>
          <div className="cut-flash" style={{ animationDelay: `${freeze}s` }} />
          <div className="cut-flash" style={{ animationDelay: `${freeze + rush}s` }} />
          <div className="shown-for" style={{ animationDelay: `${freeze}s`, animationDuration: `${rush}s` }}>
            {ora && CRIES.map(({ left, top, size, tilt }, i) => (
              <div
                key={left + top}
                className="kana absolute"
                style={{ left, top, height: `${size}vmin`, rotate: `${tilt}deg`, animationDelay: `${freeze + 0.08 + i * 0.24}s` }}
              >
                <div className="kana-tremble flex h-full" style={{ animationDelay: `${-i * 0.07}s` }}>
                  <Kana name="O" ink="fury" />
                  <Kana name="RA" ink="fury" />
                </div>
              </div>
            ))}
            <p className="kana absolute inset-x-0 bottom-[10vh] text-center" style={{ animationDelay: `${freeze + 0.1}s` }}>
              <span className="inline-block -rotate-2 border-4 border-black bg-[#FFD166] px-6 py-1 text-4xl font-black italic text-black shadow-[7px_7px_0px_0px_#000] sm:text-6xl">
                {cry}
              </span>
            </p>
          </div>
        </>
      ) : (
        <ToBeContinued delay={FINISHER.OPPONENT.freeze + FINISHER.OPPONENT.fall} />
      )}
      <p className="absolute bottom-[1.6vh] left-4 text-[11px] font-black text-white/70 sm:text-xs">CLICK OR [SPACE] TO SKIP</p>
    </div>
  );
}

function ToBeContinued({ delay }: { delay: number }) {
  return (
    <div className="to-be-continued absolute bottom-[12vh] left-[3vw] w-[min(88vw,34rem)]" style={{ animationDelay: `${delay}s` }}>
      <svg viewBox="0 0 68 18" className="block w-full overflow-visible" shapeRendering="crispEdges" aria-hidden>
        {/* the head climbs in steps, like every other slope in town */}
        <path
          d="M1 9V8H3V6H5V4H7V2H9V0H11V4H67V14H11V18H9V16H7V14H5V12H3V10H1Z"
          fill="#FAF0CA"
          stroke="#000"
          strokeWidth="1"
        />
      </svg>
      <span className="absolute inset-y-0 left-[17%] right-[3%] flex items-center justify-center whitespace-nowrap text-[min(6.4vw,2.4rem)] font-black italic leading-none tracking-tight text-[#5a3414]">
        To Be Continued
      </span>
    </div>
  );
}
