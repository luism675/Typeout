'use client';

import { useRef } from 'react';
import { getAccuracy, getWorstLetters, RECORD_MIN_LETTERS, useStatsStore } from '@/features/stats/useStatsStore';

/** The button that opens the player's records, and the board itself. */
export function Records() {
  const board = useRef<HTMLDialogElement>(null);
  const { bestWpm, bestStreak, bestHordeScore, duelsWon, duelsLost, showdownsWon, showdownsLost, fatalities, letters, clearStats } = useStatsStore();
  const accuracy = getAccuracy(letters);
  const worst = getWorstLetters(letters, 5);
  const figures = [
    { label: 'Best speed', value: bestWpm ? `${bestWpm} WPM` : '—' },
    { label: 'Accuracy', value: accuracy === null ? '—' : `${accuracy}%` },
    { label: 'Best streak', value: bestStreak ? `${bestStreak} ${bestStreak === 1 ? 'word' : 'words'}` : '—' },
    { label: 'Duels won', value: duelsWon + duelsLost ? `${duelsWon} / ${duelsWon + duelsLost}` : '—' },
    { label: 'Showdowns won', value: showdownsWon + showdownsLost ? `${showdownsWon} / ${showdownsWon + showdownsLost}` : '—' },
    { label: 'Fatalities', value: fatalities || '—' },
    { label: 'Horde record', value: bestHordeScore || '—' },
  ];

  return (
    <>
      <button
        onClick={() => board.current?.showModal()}
        className="pointer-events-auto w-full border-3 border-black bg-white px-4 py-2 text-sm font-black uppercase text-black shadow-[3px_3px_0px_0px_#000] hover:bg-gray-100 cursor-pointer"
      >
        🏆 Records
      </button>
      <dialog
        ref={board}
        aria-label="Records"
        onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        className="pointer-events-auto m-auto w-[min(92vw,30rem)] border-4 border-black bg-[#FAF0CA] font-mono text-black shadow-[8px_8px_0px_0px_#000] backdrop:bg-black/60"
      >
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <h2 className="text-center text-2xl font-black uppercase sm:text-3xl">Records</h2>
          <dl className="grid grid-cols-2 gap-2">
            {figures.map(({ label, value }) => (
              <div key={label} className="border-3 border-black bg-white px-3 py-2 last:odd:col-span-2">
                <dt className="text-[11px] font-black uppercase text-[#7F4F24]">{label}</dt>
                <dd className="text-xl font-black">{value}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-2 text-xs font-black uppercase text-[#7F4F24]">Letters you miss most</h3>
            {worst.length === 0 ? (
              <p className="text-sm font-bold">None yet. Clean hands!</p>
            ) : (
              <ul className="grid grid-cols-5 gap-2">
                {worst.map(({ letter, misses, rate }) => (
                  <li key={letter} className="border-3 border-black bg-white py-1 text-center">
                    <span className="block text-2xl font-black text-[#D90429]">{letter}</span>
                    <span className="block text-xs font-black">{misses}×</span>
                    <span className="block text-[11px] font-bold text-[#7F4F24]">{rate}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="text-[11px] font-bold text-[#7F4F24]">
            Speed and streak come from duels and showdowns; speed counts words of {RECORD_MIN_LETTERS} letters or more. Saved in this browser.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => window.confirm('Erase all your records?') && clearStats()}
              className="border-3 border-black bg-white px-3 py-2 text-xs font-black uppercase hover:bg-gray-100 cursor-pointer"
            >
              Erase
            </button>
            <button
              autoFocus
              onClick={() => board.current?.close()}
              className="flex-1 border-3 border-black bg-[#2B9348] px-3 py-2 text-sm font-black uppercase text-white cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
