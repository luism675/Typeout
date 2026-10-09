'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useHordeStore } from '@/features/horde/stores/useHordeStore';
import { useHordeLoop } from '@/features/horde/hooks/useHordeLoop';
import { SupportedLanguage } from '@/features/duel/utils/dictionary';

export function HordeArena() {
  const [typedInput, setTypedInput] = useState<string>('');
  const [isMisfire, setIsMisfire] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const {
    isPlaying,
    isGameOver,
    score,
    playerHp,
    language,
    enemies,
    isShooting,
    startGame,
    resetGame,
    setLanguage,
    submitWord,
  } = useHordeStore();

  // Run the physics/spawning loop
  useHordeLoop();

  // Keep focus on the typing input during gameplay
  useEffect(() => {
    if (isPlaying && !isGameOver) {
      inputRef.current?.focus();
    }
  }, [isPlaying, isGameOver]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const matched = submitWord(typedInput);
      if (matched) {
        setTypedInput('');
      } else {
        // Misfire feedback: input shake
        setIsMisfire(true);
        setTimeout(() => setIsMisfire(false), 200);
      }
    }
  };

  // Determine Player Sprite (Blue Cowboy Defender)
  const getPlayerSprite = () => {
    if (playerHp === 0) return '/assets/blue_die.gif';
    if (isShooting) return '/assets/blue_shoot.gif';
    return '/assets/blue_idle.gif';
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[85vh] p-4 sm:p-6 font-mono select-none w-full">
      {/* Top HUD Card */}
      <header className="w-full max-w-4xl flex justify-between items-center mb-6 border-4 border-black bg-[#FAF0CA] p-4 sm:p-5 shadow-[6px_6px_0px_0px_#000]">
        {/* Lives Indicator */}
        <div>
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">LIVES (HP)</span>
          <div className="flex gap-2 mt-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className={`w-7 h-7 sm:w-8 sm:h-8 border-3 border-black transition-colors ${
                  i < playerHp ? 'bg-[#2B9348]' : 'bg-gray-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Score Display */}
        <div className="text-center">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">SCORE</span>
          <p className="text-2xl sm:text-3xl font-black text-black">{score}</p>
        </div>

        {/* Language Switcher */}
        <div className="text-right">
          <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#7F4F24]">LANG</span>
          <div className="flex gap-2 mt-1 justify-end">
            {(['ES', 'EN'] as SupportedLanguage[]).map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                disabled={isPlaying}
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
      </header>

      {/* Main Defense Stage (Enemies marching towards player) */}
      <div className="relative border-4 border-black bg-[#E7CBA9] shadow-[8px_8px_0px_0px_#000] w-full max-w-4xl h-80 sm:h-96 md:h-[420px] overflow-hidden flex flex-col justify-end">
        {/* Background Pixel Scenery */}
        <div
          className="absolute inset-0 bg-cover bg-bottom opacity-45 pointer-events-none [image-rendering:pixelated]"
          style={{ backgroundImage: `url('/assets/background.png')` }}
        />

        {/* Scenery Decor */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/sun.png"
          alt="Sun"
          className="absolute top-4 right-10 w-16 h-16 [image-rendering:pixelated] opacity-90 pointer-events-none"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/assets/cloud.png"
          alt="Cloud"
          className="absolute top-6 left-16 w-36 h-auto [image-rendering:pixelated] opacity-75 pointer-events-none"
        />

        {/* Lane Tracks (Visual lanes for clarity) */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute bottom-[130px] sm:bottom-[150px] inset-x-0 h-0.5 bg-black/10 border-b border-dashed border-black/20" />
          <div className="absolute bottom-[68px] sm:bottom-[80px] inset-x-0 h-0.5 bg-black/10 border-b border-dashed border-black/20" />
        </div>

        {/* Defense Barrier Line (Danger zone threshold) */}
        <div className="absolute top-0 bottom-8 left-[18%] w-1 border-r-2 border-dashed border-red-500/50 pointer-events-none" />

        {/* Ground Line */}
        <div className="absolute bottom-0 inset-x-0 h-8 sm:h-10 bg-[#C49A6C] border-t-4 border-black" />

        {/* Cowboy Defender (Fixed at left) */}
        <div className="absolute bottom-10 left-6 sm:left-10 z-40 flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`player-${getPlayerSprite()}`}
            src={getPlayerSprite()}
            alt="Cowboy Defender"
            className="h-28 sm:h-36 w-auto object-contain [image-rendering:pixelated] drop-shadow-[4px_4px_0px_rgba(0,0,0,0.4)]"
          />
          <span className="mt-1 text-[11px] font-black uppercase bg-black text-white px-2 py-0.5 border-2 border-black shadow-[2px_2px_0px_0px_#000]">
            YOU
          </span>
        </div>

        {/* Marching Enemies Layer (3 Distinct Lanes) */}
        {enemies.map((enemy) => {
          const upperInput = typedInput.trim().toUpperCase();
          const isPrefixMatched = upperInput.length > 0 && enemy.word.startsWith(upperInput);

          // Lane vertical heights and base z-index
          const laneStyles = [
            { bottomClass: 'bottom-[136px] sm:bottom-[156px]', baseZ: 10, scaleClass: 'scale-90' },
            { bottomClass: 'bottom-[74px] sm:bottom-[86px]', baseZ: 20, scaleClass: 'scale-100' },
            { bottomClass: 'bottom-[12px] sm:bottom-[16px]', baseZ: 30, scaleClass: 'scale-105' },
          ];

          const currentLane = laneStyles[enemy.lane ?? 1] || laneStyles[1];
          const zIndex = isPrefixMatched ? 50 : currentLane.baseZ;

          return (
            <div
              key={enemy.id}
              className={`absolute flex flex-col items-center transition-all duration-75 ${currentLane.bottomClass} ${currentLane.scaleClass}`}
              style={{
                left: `${enemy.x}%`,
                transform: 'translateX(-50%)',
                zIndex,
              }}
            >
              {/* Floating Word Bubble */}
              <div
                className={`mb-1 px-3 py-1 border-2 border-black font-black text-xs sm:text-sm tracking-wider whitespace-nowrap shadow-[3px_3px_0px_0px_#000] transition-all select-none ${
                  isPrefixMatched
                    ? 'bg-[#FFD166] scale-110 ring-2 ring-black font-black'
                    : 'bg-white text-black'
                }`}
              >
                {enemy.word.split('').map((char, index) => {
                  const isCharTyped = isPrefixMatched && index < upperInput.length;
                  return (
                    <span
                      key={index}
                      className={
                        isCharTyped
                          ? 'text-[#2B9348] font-black underline decoration-2'
                          : 'text-black'
                      }
                    >
                      {char}
                    </span>
                  );
                })}
              </div>

              {/* Enemy Outlaw Sprite (Red Cowboy Facing Left) */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/red_idle.gif"
                alt="Approaching Outlaw"
                className="h-22 sm:h-28 w-auto object-contain [image-rendering:pixelated] drop-shadow-[3px_3px_0px_rgba(0,0,0,0.4)] [transform:scaleX(-1)]"
              />
            </div>
          );
        })}

        {/* Game Over Screen Overlay */}
        {isGameOver && (
          <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center z-30 p-6 text-center">
            <h2 className="text-3xl sm:text-5xl font-black text-white mb-2 uppercase drop-shadow-[4px_4px_0px_#000]">
              OUTLAWS OVERRAN YOU!
            </h2>
            <p className="text-lg font-bold text-[#FAF0CA] mb-6">FINAL SCORE: {score}</p>
            <button
              onClick={startGame}
              className="px-8 py-4 border-4 border-black bg-[#2B9348] text-white font-black text-xl uppercase shadow-[6px_6px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0px_0px_#000] transition-all cursor-pointer"
            >
              TRY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* Typing & Action Input Bar */}
      <div className="mt-6 w-full max-w-4xl">
        {!isPlaying ? (
          <button
            onClick={startGame}
            className="w-full py-5 border-4 border-black bg-[#C84B31] text-white font-black text-2xl uppercase tracking-wider shadow-[8px_8px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[4px_4px_0px_0px_#000] transition-all cursor-pointer"
          >
            START HORDE DEFENSE
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <div
              className={`flex items-center border-4 border-black bg-white p-3 shadow-[6px_6px_0px_0px_#000] transition-transform ${
                isMisfire ? 'translate-x-2 bg-red-100' : ''
              }`}
            >
              <span className="text-sm font-black uppercase text-[#7F4F24] px-3 select-none">
                TARGET:
              </span>
              <input
                ref={inputRef}
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="TYPE WORD & PRESS ENTER..."
                className="w-full text-xl sm:text-2xl font-black uppercase tracking-wider outline-none bg-transparent placeholder:text-gray-300 placeholder:normal-case placeholder:font-normal"
                autoFocus
                autoComplete="off"
                spellCheck="false"
              />
              <button
                onClick={() => {
                  const matched = submitWord(typedInput);
                  if (matched) setTypedInput('');
                }}
                className="ml-3 px-6 py-2.5 border-3 border-black bg-[#C84B31] text-white font-black text-sm uppercase shadow-[3px_3px_0px_0px_#000] hover:bg-[#a63c25] cursor-pointer"
              >
                FIRE [↵]
              </button>
            </div>
            <p className="text-center text-xs font-bold text-[#7F4F24]">
              Tip: Escribí la palabra que flota sobre el forajido y presiona <kbd className="px-1.5 py-0.5 bg-black text-white text-[10px]">ENTER</kbd> para dispararle antes de que llegue a tu posición.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
