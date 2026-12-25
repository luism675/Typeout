'use client';

import { useRef, type ReactNode } from 'react';
import { DifficultyToggle, LanguageToggle, ProgrammingToggle, SMALL_BUTTON, SoundToggle } from '@/components/stage/HudPieces';
import { useLanguageStore } from '@/features/settings/useLanguageStore';

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-3 border-black bg-white px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-black uppercase">{label}</p>
        <p className="text-[11px] font-bold text-[#7F4F24]">{hint}</p>
      </div>
      {children}
    </div>
  );
}

/** The button that opens the settings, and the settings: they hold for every mode. */
export function Settings() {
  const board = useRef<HTMLDialogElement>(null);
  const spanish = useLanguageStore((s) => s.language) === 'ES';
  const title = spanish ? 'Ajustes' : 'Settings';
  return (
    <>
      <button onClick={() => board.current?.showModal()} className={SMALL_BUTTON}>
        ⚙️ {title}
      </button>
      <dialog
        ref={board}
        aria-label={title}
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="pointer-events-auto m-auto w-[min(92vw,32rem)] border-4 border-black bg-[#FAF0CA] font-mono text-black shadow-[8px_8px_0px_0px_#000] backdrop:bg-black/60"
      >
        <div className="flex flex-col gap-3 p-4 sm:p-6">
          <h2 className="text-center text-2xl font-black uppercase sm:text-3xl">{title}</h2>
          <Row label={spanish ? 'Idioma' : 'Language'} hint={spanish ? 'De las palabras y los menús' : 'Of the words and the menus'}>
            <LanguageToggle />
          </Row>
          <Row label={spanish ? 'Dificultad' : 'Difficulty'} hint={spanish ? 'Showdown y Quickdraw' : 'Showdown and Quickdraw'}>
            <DifficultyToggle />
          </Row>
          <Row label={spanish ? 'Programación' : 'Programming'} hint={spanish ? 'Mezcla palabras de programación' : 'Mixes programming words in'}>
            <ProgrammingToggle />
          </Row>
          <Row label={spanish ? 'Sonido' : 'Sound'} hint={spanish ? 'Música y efectos' : 'Music and effects'}>
            <SoundToggle />
          </Row>
          <button autoFocus onClick={() => board.current?.close()} className="mt-1 cursor-pointer border-3 border-black bg-[#2B9348] px-3 py-2 text-sm font-black uppercase text-white">
            {spanish ? 'Listo' : 'Done'}
          </button>
        </div>
      </dialog>
    </>
  );
}
