'use client';

import React, { useState } from 'react';
import { DuelArena } from '@/components/duel/DuelArena';
import { HordeArena } from '@/components/horde/HordeArena';
import { GameStage } from '@/components/stage/GameStage';
import { SoundToggle } from '@/components/stage/HudPieces';
import type { GameMode } from '@/features/stage/westernScene';

const MODES: { id: GameMode; label: string }[] = [
  { id: 'DUEL', label: '⚔️ 1v1 Quickdraw' },
  { id: 'HORDE', label: '🧟 Horde Defense' },
];

export default function Home() {
  const [gameMode, setGameMode] = useState<GameMode>('DUEL');

  return (
    <main className="relative h-dvh min-h-[540px] w-full select-none overflow-hidden bg-[#2a1a22]">
      <GameStage mode={gameMode} />

      <div className="pointer-events-none relative z-20 flex h-full flex-col items-center">
        <nav className="pointer-events-auto flex w-full max-w-5xl justify-center gap-2 px-3 pt-3 sm:gap-3">
          {MODES.map(({ id, label }) => (
            <button
              key={id}
              onClick={(event) => {
                setGameMode(id);
                // otherwise a space typed in the game would press this button again
                event.currentTarget.blur();
              }}
              className={`border-3 border-black px-3 py-2 text-[11px] font-black uppercase tracking-wider transition-all sm:px-6 sm:text-sm cursor-pointer ${
                gameMode === id
                  ? '-translate-y-0.5 bg-[#C84B31] text-white shadow-[4px_4px_0px_0px_#000]'
                  : 'bg-white text-black shadow-[2px_2px_0px_0px_#000] hover:bg-gray-100'
              }`}
            >
              {label}
            </button>
          ))}
          <SoundToggle />
        </nav>

        {gameMode === 'DUEL' ? <DuelArena /> : <HordeArena />}
      </div>

      <footer className="absolute bottom-1.5 right-2 z-20 hidden text-right font-mono text-[10px] font-bold leading-tight text-white/75 [text-shadow:1px_1px_0_#000] md:block">
        <a className="hover:text-white" href="https://rudyfaile.com/2020/06/30/free-game-assets/" target="_blank" rel="noopener noreferrer">
          Sprites: Rudy Faile &amp; Artists
        </a>
        <br />
        <a className="hover:text-white" href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100348" target="_blank" rel="noopener noreferrer">
          Music: “Western Streets”, Kevin MacLeod
        </a>{' '}
        <a className="hover:text-white" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
          (CC BY 4.0)
        </a>
      </footer>
    </main>
  );
}
