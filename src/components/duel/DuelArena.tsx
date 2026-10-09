'use client';

import React, { useEffect } from 'react';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { useDuelDirector } from '@/features/duel/hooks/useDuelDirector';
import { useTypingEngine } from '@/features/duel/hooks/useTypingEngine';
import { SupportedLanguage } from '@/features/duel/utils/dictionary';

export function DuelArena() {
  // Zustand State & Actions
  const {
    phase,
    round,
    maxRounds,
    playerHp,
    opponentHp,
    targetWord,
    winner,
    lastRoundWinner,
    language,
    lastTelemetry,
    countdown,
    startMatch,
    nextRound,
    resolvePlayerShot,
    setLanguage,
  } = useDuelStore();

  // 1. Run the Duel AI Director (handles 1, 2, 3 countdown and bot timers)
  useDuelDirector();

  // 2. Typing Engine: captures keyboard events exclusively during the DRAW phase
  const isTypingActive = phase === 'DRAW';
  const { typedInput, isJammed, combo } = useTypingEngine({
    targetWord,
    isDuelActive: isTypingActive,
    onSuccess: (telemetry) => {
      resolvePlayerShot(telemetry);
    },
  });

  // Auto-advance round after resolution (1.4s intermission)
  useEffect(() => {
    if (phase !== 'RESOLUTION') return;
    const timer = setTimeout(() => {
      nextRound();
    }, 1400);
    return () => clearTimeout(timer);
  }, [phase, nextRound]);

  // Determine Player Sprite (Blue Cowboy)
  const getPlayerSprite = () => {
    if (playerHp === 0) return '/assets/blue_die.gif';
    if (phase === 'RESOLUTION' && lastRoundWinner === 'PLAYER') return '/assets/blue_shoot.gif';
    if (phase === 'DRAW') return '/assets/blue_draw.gif';
    return '/assets/blue_idle.gif';
  };

  // Determine Opponent Sprite (Red Outlaw)
  const getOpponentSprite = () => {
    if (opponentHp === 0) return '/assets/red_die.gif';
    if (phase === 'RESOLUTION' && lastRoundWinner === 'OPPONENT') return '/assets/red_shoot.gif';
    if (phase === 'DRAW') return '/assets/red_draw.gif';
    return '/assets/red_idle.gif';
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#F5EBE0] p-4 sm:p-8 font-mono select-none relative">
      {/* Top HUD Card (Enlarged) */}
      <header className="w-full max-w-4xl flex justify-between items-center mb-6 border-4 border-black bg-[#FAF0CA] p-5 sm:p-6 shadow-[6px_6px_0px_0px_#000]">
        {/* Player Life Indicator */}
        <div>
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">YOU (HP)</span>
          <div className="flex gap-2 mt-1.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className={`w-7 h-7 sm:w-9 sm:h-9 border-3 border-black transition-colors ${
                  i < playerHp ? 'bg-[#2B9348]' : 'bg-gray-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Round Counter & Language Toggle */}
        <div className="text-center">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">
            ROUND {round} / {maxRounds}
          </span>
          <div className="flex gap-2 mt-2 justify-center">
            {(['ES', 'EN'] as SupportedLanguage[]).map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                disabled={phase !== 'IDLE' && phase !== 'GAME_OVER'}
                className={`px-3 py-1 text-xs sm:text-sm font-black border-2 border-black transition-all ${
                  language === lang
                    ? 'bg-black text-white shadow-[2px_2px_0px_0px_#000]'
                    : 'bg-white text-black hover:bg-gray-100'
                } disabled:opacity-50 cursor-pointer`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        {/* Opponent Life Indicator */}
        <div className="text-right">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">OUTLAW (HP)</span>
          <div className="flex gap-2 mt-1.5 justify-end">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className={`w-7 h-7 sm:w-9 sm:h-9 border-3 border-black transition-colors ${
                  i < opponentHp ? 'bg-[#C84B31]' : 'bg-gray-300'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      {/* Main Duel Stage (Enlarged Stage & Sprites) */}
      <div className="relative border-4 border-black bg-[#E7CBA9] shadow-[8px_8px_0px_0px_#000] w-full max-w-4xl h-80 sm:h-96 md:h-[420px] overflow-hidden flex flex-col justify-end">
        {/* Background Pixel Scenery */}
        <div
          className="absolute inset-0 bg-cover bg-bottom opacity-45 pointer-events-none [image-rendering:pixelated]"
          style={{ backgroundImage: `url('/assets/background.png')` }}
        />

        {/* Sun & Cloud Decor */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/sun.png"
          alt="Desert sun"
          className="absolute top-4 right-10 w-16 h-16 sm:w-20 sm:h-20 [image-rendering:pixelated] opacity-90 pointer-events-none"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/cloud.png"
          alt="Cloud"
          className="absolute top-6 left-12 w-36 sm:w-48 h-auto [image-rendering:pixelated] opacity-75 pointer-events-none"
        />

        {/* Cactus Decor */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/cactus.png"
          alt="Cactus"
          className="absolute bottom-8 left-1/2 -translate-x-1/2 w-12 sm:w-16 h-auto [image-rendering:pixelated] opacity-90 pointer-events-none"
        />

        {/* Ground Line */}
        <div className="absolute bottom-0 inset-x-0 h-8 sm:h-10 bg-[#C49A6C] border-t-4 border-black" />

        {/* Characters Arena Layer */}
        <div className="relative z-10 w-full flex justify-between items-end px-12 sm:px-20 md:px-24 pb-6">
          {/* Player Cowboy */}
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`player-${getPlayerSprite()}`}
              src={getPlayerSprite()}
              alt="Player Cowboy"
              className="h-28 sm:h-36 md:h-44 w-auto object-contain [image-rendering:pixelated] drop-shadow-[4px_4px_0px_rgba(0,0,0,0.4)]"
            />
            <span className="mt-2 text-xs font-black uppercase tracking-wider bg-black text-white px-2 py-0.5 border-2 border-black shadow-[2px_2px_0px_0px_#000]">
              YOU
            </span>
          </div>

          {/* Opponent Outlaw (Flipped horizontally) */}
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`opponent-${getOpponentSprite()}`}
              src={getOpponentSprite()}
              alt="Opponent Outlaw"
              className="h-28 sm:h-36 md:h-44 w-auto object-contain [image-rendering:pixelated] drop-shadow-[4px_4px_0px_rgba(0,0,0,0.4)] [transform:scaleX(-1)]"
            />
            <span className="mt-2 text-xs font-black uppercase tracking-wider bg-[#C84B31] text-white px-2 py-0.5 border-2 border-black shadow-[2px_2px_0px_0px_#000]">
              OUTLAW
            </span>
          </div>
        </div>

        {/* 1, 2, 3 Countdown Overlay (No container box, raw red number) */}
        {phase === 'STANDOFF' && countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
            <span
              key={countdown}
              className="text-8xl sm:text-9xl md:text-[10rem] font-black text-[#D90429] drop-shadow-[4px_4px_0px_#000] animate-bounce select-none"
            >
              {countdown}
            </span>
          </div>
        )}

        {/* Resolution Overlay */}
        {phase === 'RESOLUTION' && (
          <div className="absolute inset-0 bg-black/30 flex flex-col items-center justify-center z-20">
            <span className="px-8 py-3 border-4 border-black bg-white font-black text-3xl sm:text-4xl shadow-[6px_6px_0px_0px_#000]">
              {lastRoundWinner === 'PLAYER' ? 'HIT!' : 'MISSED!'}
            </span>
            {lastTelemetry && lastRoundWinner === 'PLAYER' && (
              <p className="mt-3 text-sm font-black text-black bg-[#FAF0CA] border-2 border-black px-3 py-1 shadow-[3px_3px_0px_0px_#000]">
                SPEED: {lastTelemetry.wpm} WPM | {lastTelemetry.accuracy}% ACCURACY
              </p>
            )}
          </div>
        )}

        {/* Jam Alert Overlay */}
        {isJammed && (
          <div className="absolute inset-0 bg-[#C84B31]/40 flex items-center justify-center z-20">
            <span className="px-6 py-3 border-4 border-black bg-[#D90429] text-white font-black text-2xl sm:text-3xl shadow-[6px_6px_0px_0px_#000]">
              GUN JAMMED!
            </span>
          </div>
        )}
      </div>

      {/* Action / Typing Section (Enlarged) */}
      <div className="mt-8 w-full max-w-2xl">
        {phase === 'IDLE' && (
          <div className="flex flex-col gap-3">
            <button
              onClick={startMatch}
              className="w-full py-5 border-4 border-black bg-[#C84B31] text-white font-black text-2xl sm:text-3xl uppercase tracking-wider shadow-[8px_8px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#000] transition-all cursor-pointer"
            >
              START DUEL
            </button>
            <p className="text-center text-xs sm:text-sm font-bold text-[#7F4F24]">
              Quickdraw rules: Watch the 1, 2, 3 countdown, then type the word as fast as you can!
            </p>
          </div>
        )}

        {phase === 'DRAW' && (
          <div className="border-4 border-black bg-white p-6 sm:p-8 shadow-[8px_8px_0px_0px_#000] text-center">
            <p className="text-xs sm:text-sm font-black text-[#7F4F24] uppercase tracking-wider mb-3">
              DRAW! TYPE NOW:
            </p>
            <div className="text-5xl sm:text-6xl md:text-7xl font-black tracking-widest break-all">
              {targetWord.split('').map((char, index) => {
                const isTyped = index < typedInput.length;
                const isCurrent = index === typedInput.length;
                return (
                  <span
                    key={index}
                    className={`inline-block ${
                      isTyped
                        ? 'text-[#2B9348]'
                        : isCurrent
                        ? 'text-black underline decoration-6 decoration-[#C84B31]'
                        : 'text-gray-300'
                    }`}
                  >
                    {char}
                  </span>
                );
              })}
            </div>
            {combo > 1 && (
              <p className="mt-4 text-sm font-black text-[#C84B31] uppercase">
                {combo}x STREAK ACTIVE!
              </p>
            )}
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="border-4 border-black bg-white p-6 sm:p-8 shadow-[8px_8px_0px_0px_#000] text-center">
            <h2 className="text-3xl sm:text-4xl font-black mb-3 uppercase">
              {winner === 'PLAYER' ? 'VICTORY IN THE DESERT!' : 'YOU BIT THE DUST!'}
            </h2>
            <p className="text-base font-bold text-[#7F4F24] mb-6">
              {winner === 'PLAYER'
                ? 'Fastest hands in the west.'
                : 'Need to refine your finger travel, partner.'}
            </p>
            <button
              onClick={startMatch}
              className="w-full py-4 border-4 border-black bg-[#2B9348] text-white font-black text-xl sm:text-2xl uppercase tracking-wider shadow-[6px_6px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0px_0px_#000] transition-all cursor-pointer"
            >
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Attribution Badge (Fixed corner) */}
      <footer className="fixed bottom-3 right-3 z-50">
        <a
          href="https://rudyfaile.com/2020/06/30/free-game-assets/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black tracking-wide border-2 border-black bg-[#FAF0CA] text-black shadow-[3px_3px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0px_0px_#000] transition-all cursor-pointer"
        >
          <span>Assets: Rudy Faile &amp; Artists</span>
          <span className="text-[10px]">↗</span>
        </a>
      </footer>
    </div>
  );
}
