'use client';

import React, { useEffect } from 'react';
import { BIG_BUTTON, HealthPips, LanguageToggle, PANEL } from '@/components/stage/HudPieces';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { useDuelDirector } from '@/features/duel/hooks/useDuelDirector';
import { useTypingEngine } from '@/features/duel/hooks/useTypingEngine';
import { audio } from '@/features/stage/audio';

export function DuelArena() {
  const {
    phase, round, maxRounds, playerHp, opponentHp, targetWord, winner, lastRoundWinner, language, lastTelemetry,
    countdown, startMatch, nextRound, resolvePlayerShot, setLanguage,
  } = useDuelStore();

  // 1. Run the Duel AI Director (handles 1, 2, 3 countdown and bot timers)
  useDuelDirector();

  // 2. Typing Engine: captures keyboard events exclusively during the DRAW phase
  const { typedInput, isJammed, combo } = useTypingEngine({
    targetWord,
    isDuelActive: phase === 'DRAW',
    onSuccess: (telemetry) => resolvePlayerShot(telemetry),
    onMismatch: () => audio.play('jam', { gain: 0.9 }),
  });

  // Each right letter turns the cylinder one notch, a little higher every time
  useEffect(() => {
    if (typedInput.length > 0) audio.play('tick', { gain: 0.6, rate: 0.95 + typedInput.length * 0.05 });
  }, [typedInput.length]);

  // Auto-advance round after resolution (1.4s intermission)
  useEffect(() => {
    if (phase !== 'RESOLUTION') return;
    const timer = setTimeout(() => {
      nextRound();
    }, 1400);
    return () => clearTimeout(timer);
  }, [phase, nextRound]);

  const cinematic = phase === 'STANDOFF' || phase === 'DRAW';

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-between px-3 pb-6 pt-3 font-mono sm:px-6 sm:pb-9">
      {/* Letterbox bars close in while both are waiting to draw */}
      <div className={`letterbox top-0 ${cinematic ? '' : '-translate-y-full'}`} />
      <div className={`letterbox bottom-0 ${cinematic ? '' : 'translate-y-full'}`} />

      <header className="relative flex w-full items-start justify-between gap-2 lg:-mt-13">
        <HealthPips label="YOU (HP)" hp={playerHp} color="#2B9348" />
        <div className={`${PANEL} flex flex-col items-center gap-1.5 px-3 py-2 text-center sm:px-4 lg:mt-14`}>
          <span className="text-[11px] font-black uppercase tracking-wider text-[#7F4F24] sm:text-sm">
            ROUND {round} / {maxRounds}
          </span>
          <LanguageToggle language={language} disabled={phase !== 'IDLE' && phase !== 'GAME_OVER'} onChange={setLanguage} />
        </div>
        <HealthPips label="OUTLAW (HP)" hp={opponentHp} color="#C84B31" alignRight />
      </header>

      {phase === 'STANDOFF' && countdown !== null && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            key={countdown}
            className="countdown -mt-24 text-8xl font-black text-[#D90429] [text-shadow:5px_5px_0_#000] sm:text-9xl md:text-[10rem]"
          >
            {countdown}
          </span>
        </div>
      )}

      {phase === 'RESOLUTION' && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-40">
          <span className="stamp border-4 border-black bg-white px-8 py-3 text-3xl font-black text-black shadow-[6px_6px_0px_0px_#000] sm:text-4xl">
            {lastRoundWinner === 'PLAYER' ? 'HIT!' : 'TOO SLOW!'}
          </span>
          {lastTelemetry && lastRoundWinner === 'PLAYER' && (
            <p className="rise mt-3 border-2 border-black bg-[#FAF0CA] px-3 py-1 text-sm font-black text-black shadow-[3px_3px_0px_0px_#000]">
              SPEED: {lastTelemetry.wpm} WPM | {lastTelemetry.accuracy}% ACCURACY
            </p>
          )}
        </div>
      )}

      <div className="w-full max-w-2xl">
        {phase === 'IDLE' && (
          <div className="flex flex-col gap-3">
            <button onClick={startMatch} className={`${BIG_BUTTON} bg-[#C84B31]`}>
              START DUEL
            </button>
            <p className="text-center text-xs font-bold text-white [text-shadow:1px_1px_0_#000,0_0_6px_#000] sm:text-sm">
              Quickdraw rules: Watch the 1, 2, 3 countdown, then type the word as fast as you can!
            </p>
          </div>
        )}

        {phase === 'DRAW' && (
          <div className={`rise border-4 border-black bg-white p-4 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,0.85)] sm:p-6 ${isJammed ? 'jammed' : ''}`}>
            <p className={`mb-2 text-xs font-black uppercase tracking-wider sm:text-sm ${isJammed ? 'text-[#D90429]' : 'text-[#7F4F24]'}`}>
              {isJammed ? 'GUN JAMMED!' : 'DRAW! TYPE NOW:'}
            </p>
            <div
              className="whitespace-nowrap font-black tracking-widest"
              style={{ fontSize: `min(3.75rem, calc(min(100vw - 5rem, 38rem) / ${targetWord.length * 0.72}))`, lineHeight: 1.1 }}
            >
              {targetWord.split('').map((char, index) => (
                <span
                  key={index}
                  className={`inline-block ${
                    index < typedInput.length
                      ? 'letter-hit text-[#2B9348]'
                      : index === typedInput.length
                        ? 'text-black underline decoration-[#C84B31] decoration-6'
                        : 'text-gray-400'
                  }`}
                >
                  {char}
                </span>
              ))}
            </div>
            {combo > 1 && <p className="mt-3 text-sm font-black uppercase text-[#C84B31]">{combo}x STREAK ACTIVE!</p>}
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className={`${PANEL} rise-late p-4 text-center text-black sm:p-6`}>
            <h2 className="mb-1 text-2xl font-black uppercase sm:text-3xl">
              {winner === 'PLAYER' ? 'VICTORY IN THE DESERT!' : 'YOU BIT THE DUST!'}
            </h2>
            <p className="mb-4 text-sm font-bold text-[#7F4F24] sm:text-base">
              {winner === 'PLAYER' ? 'Fastest hands in the west.' : 'Need to refine your finger travel, partner.'}
            </p>
            <button onClick={startMatch} className={`${BIG_BUTTON} bg-[#2B9348]`}>
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
