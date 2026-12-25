'use client';

import React, { useEffect } from 'react';
import { BIG_BUTTON, HealthPips, MenuButton, PANEL } from '@/components/stage/HudPieces';
import { DrawGauge } from '@/components/duel/DrawGauge';
import { DuelFinisher } from '@/components/duel/DuelFinisher';
import { DuelIntro } from '@/components/duel/DuelIntro';
import { RivalPicker } from '@/components/duel/RivalPicker';
import { Records } from '@/components/stage/Records';
import { StandGauge } from '@/components/stage/StandGauge';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { getNextRival, getRival, useRivalStore } from '@/features/duel/stores/useRivalStore';
import { useDuelDirector } from '@/features/duel/hooks/useDuelDirector';
import { useTypingEngine } from '@/features/duel/hooks/useTypingEngine';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import { STAND_LETTERS } from '@/features/stand/stand';
import { audio } from '@/features/stage/audio';

export function DuelArena({ onExit }: { onExit: () => void }) {
  const language = useLanguageStore((s) => s.language);
  const {
    phase, round, maxRounds, playerHp, opponentHp, targetWord, winner, lastRoundWinner, lastTelemetry,
    countdown, startMatch, nextRound, resolvePlayerShot, beginStandoff, endFinisher, drawMs,
    standCharge, timeStopped, typeLetter, stopTime,
    covered, swapped, newRecord, resetMatch,
  } = useDuelStore();
  const { rivalId, chooseRival } = useRivalStore();
  const rival = getRival(rivalId);
  const nextRival = winner === 'PLAYER' ? getNextRival(rival.id) : undefined;

  // 1. Run the Duel AI Director (handles 1, 2, 3 countdown and bot timers)
  useDuelDirector();

  // 2. Typing Engine: captures keyboard events exclusively during the DRAW phase
  const { typedInput, isJammed, combo } = useTypingEngine({
    targetWord,
    isDuelActive: phase === 'DRAW',
    onSuccess: (telemetry) => resolvePlayerShot(telemetry),
    onHit: (index) => typeLetter(index, true),
    onMismatch: (index) => {
      typeLetter(index, false);
      audio.play('jam', { gain: 0.9 });
    },
  });

  // The space bar lets the Stand out
  useEffect(() => {
    if (phase !== 'DRAW') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) stopTime();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, stopTime]);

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

  const scene = phase === 'INTRO' || phase === 'FINISHER';
  const cinematic = scene || phase === 'STANDOFF' || phase === 'DRAW';

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-between px-3 pb-6 pt-3 font-mono sm:px-6 sm:pb-9">
      {/* Letterbox bars close in while both are waiting to draw */}
      <div className={`letterbox top-0 ${cinematic ? '' : '-translate-y-full'}`} />
      <div className={`letterbox bottom-0 ${cinematic ? '' : 'translate-y-full'}`} />

      <header className={`relative flex w-full items-start justify-between gap-1 transition-opacity duration-200 ${scene ? 'opacity-0' : ''}`}>
        <HealthPips label="YOU (HP)" hp={playerHp} color="#2B9348" />
        <div className={`${PANEL} flex flex-col items-center gap-1.5 px-1.5 py-2 text-center sm:px-4`}>
          <span className="text-[11px] font-black uppercase tracking-wider text-[#7F4F24] sm:text-sm">
            ROUND {round} / {maxRounds}
          </span>
          <MenuButton onClick={onExit} />
        </div>
        <HealthPips label={rival.name} hp={opponentHp} color="#C84B31" alignRight />
      </header>

      {phase === 'INTRO' && <DuelIntro round={round} maxRounds={maxRounds} rival={rival} language={language} onSkip={beginStandoff} />}

      {phase === 'FINISHER' && winner && <DuelFinisher winner={winner} onSkip={endFinisher} />}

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
              {newRecord && <span className="text-[#D90429]">NEW RECORD! </span>}
              SPEED: {lastTelemetry.wpm} WPM | {lastTelemetry.accuracy}% ACCURACY
            </p>
          )}
        </div>
      )}

      <div className="w-full max-w-2xl">
        {phase === 'IDLE' && (
          <div className="flex flex-col gap-3">
            <RivalPicker language={language} />
            <button onClick={startMatch} className={`${BIG_BUTTON} bg-[#C84B31]`}>
              START DUEL
            </button>
            <Records />
            <p className="text-center text-xs font-bold text-white [text-shadow:1px_1px_0_#000,0_0_6px_#000] sm:text-sm">
              Quickdraw rules: Watch the 1, 2, 3 countdown, then type the word before the outlaw draws! Clean letters charge your Stand: press SPACE to stop time.
            </p>
          </div>
        )}

        {phase === 'DRAW' && (
          <div className={`rise border-4 border-black bg-white p-4 text-center shadow-[8px_8px_0px_0px_rgba(0,0,0,0.85)] sm:p-6 ${isJammed ? 'jammed' : ''}`}>
            <p className={`mb-2 text-xs font-black uppercase tracking-wider sm:text-sm ${isJammed ? 'text-[#D90429]' : 'text-[#7F4F24]'}`}>
              {isJammed ? 'GUN JAMMED!' : swapped ? 'SWITCHED! NEW WORD:' : 'DRAW! TYPE NOW:'}
            </p>
            <DrawGauge key={targetWord} drawMs={drawMs} held={timeStopped} />
            <div
              key={`word-${targetWord}`}
              className="whitespace-nowrap font-black tracking-widest"
              style={{ fontSize: `min(3.75rem, calc(min(100vw - 5rem, 38rem) / ${targetWord.length * 0.72}))`, lineHeight: 1.1 }}
            >
              {targetWord.split('').map((char, index) => (
                <span
                  key={index}
                  className={`relative inline-block ${
                    index < typedInput.length
                      ? 'letter-hit text-[#2B9348]'
                      : index === typedInput.length
                        ? 'text-black underline decoration-[#C84B31] decoration-6'
                        : 'text-gray-400'
                  }`}
                >
                  {char}
                  {/* stopped time holds the rival's Stand too, and what it covers can be read */}
                  {covered.includes(index) && index >= typedInput.length && !timeStopped && (
                    <span className="letter-cover absolute inset-x-[4%] inset-y-[8%] border-2 border-black" style={{ backgroundColor: rival.aura.edge }} />
                  )}
                </span>
              ))}
            </div>
            {combo > 1 && <p className="mt-3 text-sm font-black uppercase text-[#C84B31]">{combo}x STREAK ACTIVE!</p>}
            <div className="mx-auto mt-3 max-w-md">
              <StandGauge charge={standCharge} full={STAND_LETTERS.DUEL} stopped={timeStopped} onRelease={stopTime} />
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className={`${PANEL} rise-late p-4 text-center text-black sm:p-6`}>
            <h2 className="mb-1 text-2xl font-black uppercase sm:text-3xl">
              {winner === 'PLAYER' ? 'VICTORY IN THE DESERT!' : 'YOU BIT THE DUST!'}
            </h2>
            <p className="mb-4 text-sm font-bold text-[#7F4F24] sm:text-base">
              {winner !== 'PLAYER'
                ? `${rival.name} is still standing. Refine your finger travel, partner.`
                : nextRival
                  ? `${rival.name} is down. ${nextRival.name} wants a word with you.`
                  : `${rival.name} is down. Nobody left to face: fastest hands in the west!`}
            </p>
            {nextRival ? (
              <button
                onClick={() => {
                  chooseRival(nextRival.id);
                  startMatch();
                }}
                className={`${BIG_BUTTON} bg-[#C84B31]`}
              >
                FACE {nextRival.name}
              </button>
            ) : (
              <button onClick={startMatch} className={`${BIG_BUTTON} bg-[#2B9348]`}>
                PLAY AGAIN
              </button>
            )}
            <div className="mt-4 flex gap-3">
              <button
                onClick={resetMatch}
                className="w-full border-3 border-black bg-white px-4 py-2 text-sm font-black uppercase shadow-[3px_3px_0px_0px_#000] hover:bg-gray-100 cursor-pointer"
              >
                Rivals
              </button>
              <Records />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
