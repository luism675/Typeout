'use client';

import { useEffect } from 'react';
import { useLanguageStore } from '@/features/settings/useLanguageStore';

/** The first thing on screen. The key or click that leaves it is also what lets the browser play sound. */
export function TitleScreen({ onStart }: { onStart: () => void }) {
  const spanish = useLanguageStore((s) => s.language) === 'ES';
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <button onClick={onStart} className="pointer-events-auto flex h-full w-full cursor-pointer flex-col items-center justify-between py-[9vh] font-mono">
      <span className="flex flex-col items-center gap-4">
        <span className="stamp border-6 border-black bg-[#FFD166] px-6 py-1 text-6xl font-black italic text-black shadow-[10px_10px_0px_0px_#000] sm:text-8xl">TYPEOUT</span>
        <span className="rise border-2 border-black bg-[#FAF0CA] px-3 py-1 text-xs font-black uppercase text-black sm:text-base">
          {spanish ? 'Duelos de teclado en el Viejo Oeste' : 'Typing duels in the Wild West'}
        </span>
      </span>
      <span className="title-prompt bg-black px-5 py-2 text-base font-black uppercase tracking-widest text-white sm:text-xl">
        {spanish ? 'Pulsa cualquier tecla' : 'Press any key'}
      </span>
    </button>
  );
}
