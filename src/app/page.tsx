'use client';

import React, { useState } from 'react';
import { DuelArena } from '@/components/duel/DuelArena';
import { HordeArena } from '@/components/horde/HordeArena';

export default function Home() {
  const [gameMode, setGameMode] = useState<'DUEL' | 'HORDE'>('DUEL');

  return (
    <main className="min-h-screen w-full bg-[#F5EBE0] flex flex-col items-center">
      {/* Top Mode Selector Navigation */}
      <nav className="w-full max-w-4xl pt-4 px-4 sm:px-6 flex justify-center gap-3 z-40">
        <button
          onClick={() => setGameMode('DUEL')}
          className={`px-4 sm:px-6 py-2 border-3 border-black font-black text-xs sm:text-sm tracking-wider uppercase transition-all cursor-pointer ${
            gameMode === 'DUEL'
              ? 'bg-[#C84B31] text-white shadow-[4px_4px_0px_0px_#000] -translate-y-0.5'
              : 'bg-white text-black hover:bg-gray-100 shadow-[2px_2px_0px_0px_#000]'
          }`}
        >
          ⚔️ 1v1 Quickdraw
        </button>
        <button
          onClick={() => setGameMode('HORDE')}
          className={`px-4 sm:px-6 py-2 border-3 border-black font-black text-xs sm:text-sm tracking-wider uppercase transition-all cursor-pointer ${
            gameMode === 'HORDE'
              ? 'bg-[#C84B31] text-white shadow-[4px_4px_0px_0px_#000] -translate-y-0.5'
              : 'bg-white text-black hover:bg-gray-100 shadow-[2px_2px_0px_0px_#000]'
          }`}
        >
          🧟 Horde Defense
        </button>
      </nav>

      {/* Active Arena Mode */}
      <div className="w-full">
        {gameMode === 'DUEL' ? <DuelArena /> : <HordeArena />}
      </div>
    </main>
  );
}
