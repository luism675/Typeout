'use client';

import { useCallback, useState } from 'react';
import { DuelArena } from '@/components/duel/DuelArena';
import { HomeScreen, type PlayableMode } from '@/components/home/HomeScreen';
import { TitleScreen } from '@/components/home/TitleScreen';
import { HordeArena } from '@/components/horde/HordeArena';
import { ShowdownArena } from '@/components/showdown/ShowdownArena';
import { GameStage } from '@/components/stage/GameStage';
import { useDuelStore } from '@/features/duel/stores/useDuelStore';
import { useHordeStore } from '@/features/horde/stores/useHordeStore';
import { useShowdownStore } from '@/features/showdown/useShowdownStore';

export default function Home() {
  const [screen, setScreen] = useState<'TITLE' | 'HOME' | 'PLAYING'>('TITLE');
  const [mode, setMode] = useState<PlayableMode>('SHOWDOWN');
  const [equipping, setEquipping] = useState(false);
  const goHome = useCallback(() => setScreen('HOME'), []);

  /** Whatever was going on is called off. */
  const exit = () => {
    goHome();
    useDuelStore.getState().resetMatch();
    useHordeStore.getState().resetGame();
    useShowdownStore.getState().reset();
  };

  return (
    <main className="relative h-dvh min-h-[540px] w-full select-none overflow-hidden bg-[#2a1a22]">
      <GameStage mode={screen === 'PLAYING' ? mode : 'HOME'} aside={equipping} />

      <div className="pointer-events-none relative z-20 flex h-full flex-col items-center">
        {screen === 'TITLE' && <TitleScreen onStart={goHome} />}
        {screen === 'HOME' && (
          <HomeScreen mode={mode} onMode={setMode} onPlay={() => setScreen('PLAYING')} equipping={equipping} onEquip={setEquipping} />
        )}
        {screen === 'PLAYING' && mode === 'SHOWDOWN' && <ShowdownArena onExit={exit} />}
        {screen === 'PLAYING' && mode === 'DUEL' && <DuelArena onExit={exit} />}
        {screen === 'PLAYING' && mode === 'HORDE' && <HordeArena onExit={exit} />}
      </div>

      {screen === 'TITLE' && (
        <footer className="absolute bottom-1.5 right-2 z-20 text-right font-mono text-[10px] font-bold leading-tight text-white/75 [text-shadow:1px_1px_0_#000]">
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
      )}
    </main>
  );
}
