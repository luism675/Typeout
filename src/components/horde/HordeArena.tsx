'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BIG_BUTTON, HealthPips, MenuButton, PANEL } from '@/components/stage/HudPieces';
import { Records } from '@/components/stage/Records';
import { StandGauge } from '@/components/stage/StandGauge';
import { STAND_LETTERS } from '@/features/stand/stand';
import { useHordeStore } from '@/features/horde/stores/useHordeStore';
import { useHordeLoop } from '@/features/horde/hooks/useHordeLoop';
import { audio } from '@/features/stage/audio';
import { enemyLabels } from '@/features/stage/enemyLabels';

function EnemyWord({ id, word, typed }: { id: string; word: string; typed: string }) {
  const matched = typed.length > 0 && word.startsWith(typed);
  const register = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      enemyLabels.set(id, element);
      return () => {
        enemyLabels.delete(id);
      };
    },
    [id]
  );

  return (
    <div ref={register} className="absolute left-0 top-0" style={{ visibility: 'hidden', zIndex: matched ? 30 : 10 }}>
      <div
        className={`word-tag whitespace-nowrap border-2 border-black px-2.5 py-1 text-sm font-black tracking-wider text-black shadow-[3px_3px_0px_0px_#000] transition-[scale,background-color] duration-100 sm:text-base ${
          matched ? 'scale-115 bg-[#FFD166]' : 'bg-white'
        }`}
      >
        {word.split('').map((char, index) => (
          <span key={index} className={matched && index < typed.length ? 'text-[#1d7a36] underline decoration-2' : ''}>
            {char}
          </span>
        ))}
      </div>
    </div>
  );
}

export function HordeArena({ onExit }: { onExit: () => void }) {
  const [typedInput, setTypedInput] = useState<string>('');
  const [isMisfire, setIsMisfire] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const {
    isPlaying, isGameOver, score, playerHp, enemies, startGame, submitWord, typeLetter,
    standCharge, timeStop, stopTime,
  } = useHordeStore();

  // Run the physics/spawning loop
  useHordeLoop();

  // Keep focus on the typing input during gameplay
  useEffect(() => {
    if (isPlaying && !isGameOver) {
      inputRef.current?.focus();
    }
  }, [isPlaying, isGameOver]);

  const start = () => {
    setTypedInput('');
    startGame();
  };

  const fire = () => {
    if (submitWord(typedInput)) {
      setTypedInput('');
    } else {
      // Misfire feedback: input shake
      audio.play('jam', { gain: 0.9 });
      setIsMisfire(true);
      setTimeout(() => setIsMisfire(false), 250);
    }
    inputRef.current?.focus();
  };

  const releaseStand = () => {
    // whatever was half typed belongs to an outlaw about to fall
    if (stopTime()) setTypedInput('');
    inputRef.current?.focus();
  };

  const typed = typedInput.trim().toUpperCase();

  return (
    <div className="flex w-full flex-1 flex-col items-center justify-between px-3 pb-6 pt-3 font-mono sm:px-6 sm:pb-8">
      <div className="absolute inset-0 overflow-hidden">
        {isPlaying && enemies.map((enemy) => <EnemyWord key={enemy.id} id={enemy.id} word={enemy.word} typed={typed} />)}
      </div>

      <header className="relative flex w-full items-start justify-between gap-2">
        <HealthPips label="LIVES (HP)" hp={playerHp} color="#2B9348" />
        <div className={`${PANEL} min-w-24 px-3 py-1.5 text-center sm:min-w-36`}>
          <span className="text-[11px] font-black uppercase tracking-wider text-[#7F4F24] sm:text-sm">SCORE</span>
          <p key={score} className="score-pop text-2xl font-black text-black sm:text-3xl">
            {score}
          </p>
        </div>
        <MenuButton onClick={onExit} />
      </header>

      <div className="pointer-events-auto relative w-full max-w-3xl">
        {isGameOver && (
          <div className="rise-late mb-5 text-center">
            <h2 className="mb-1 text-3xl font-black uppercase text-white [text-shadow:4px_4px_0_#000] sm:text-5xl">OUTLAWS OVERRAN YOU!</h2>
            <p className="text-lg font-bold text-[#FAF0CA] [text-shadow:2px_2px_0_#000]">FINAL SCORE: {score}</p>
          </div>
        )}
        {!isPlaying ? (
          <div className="flex flex-col gap-3">
            <button onClick={start} className={`${BIG_BUTTON} ${isGameOver ? 'bg-[#2B9348]' : 'bg-[#C84B31]'}`}>
              {isGameOver ? 'TRY AGAIN' : 'START HORDE DEFENSE'}
            </button>
            <Records />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <StandGauge charge={standCharge} full={STAND_LETTERS.HORDE} stopped={timeStop > 0} onRelease={releaseStand} />
            <div className={`flex items-center border-4 border-black p-2 shadow-[6px_6px_0px_0px_rgba(0,0,0,0.85)] sm:p-3 ${isMisfire ? 'jammed bg-red-100' : 'bg-white'}`}>
              <span className="hidden px-3 text-sm font-black uppercase text-[#7F4F24] sm:inline">TARGET:</span>
              <input
                ref={inputRef}
                type="text"
                aria-label="Type the word over an outlaw"
                value={typedInput}
                onChange={(e) => {
                  if (e.target.value.length > typedInput.length) audio.play('tick', { gain: 0.5, rate: 0.95 + e.target.value.length * 0.04 });
                  typeLetter(typed, e.target.value.trim().toUpperCase());
                  setTypedInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === ' ') {
                    e.preventDefault();
                    if (!e.repeat) releaseStand();
                    return;
                  }
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  fire();
                }}
                placeholder="TYPE WORD & PRESS ENTER..."
                className="w-full min-w-0 bg-transparent px-2 text-lg font-black uppercase tracking-wider text-black outline-none placeholder:font-normal placeholder:text-gray-400 sm:text-2xl"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck="false"
              />
              <button
                onClick={fire}
                className="ml-3 whitespace-nowrap border-3 border-black bg-[#C84B31] px-4 py-2 text-sm font-black uppercase text-white shadow-[3px_3px_0px_0px_#000] hover:bg-[#a63c25] sm:px-6 cursor-pointer"
              >
                FIRE [↵]
              </button>
            </div>
            <p className="hidden text-center text-xs font-bold text-white [text-shadow:1px_1px_0_#000,0_0_6px_#000] sm:block">
              Tip: Escribí la palabra que flota sobre el forajido y presiona <kbd className="bg-black px-1.5 py-0.5 text-[10px] text-white">ENTER</kbd> para dispararle antes de que llegue a tu posición. Con el Stand lleno, <kbd className="bg-black px-1.5 py-0.5 text-[10px] text-white">ESPACIO</kbd> detiene el tiempo y acaba con todos.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
