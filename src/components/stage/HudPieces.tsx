'use client';

import { useSyncExternalStore } from 'react';
import { audio } from '@/features/stage/audio';
import type { SupportedLanguage } from '@/features/duel/utils/dictionary';

export const PANEL = 'pointer-events-auto border-4 border-black bg-[#FAF0CA] shadow-[6px_6px_0px_0px_rgba(0,0,0,0.85)]';
export const BIG_BUTTON =
  'pointer-events-auto w-full border-4 border-black py-4 text-xl font-black uppercase tracking-wider text-white shadow-[6px_6px_0px_0px_#000] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0px_0px_#000] active:translate-x-1.5 active:translate-y-1.5 active:shadow-none sm:text-2xl cursor-pointer';

export function HealthPips({ label, hp, color, alignRight = false }: { label: string; hp: number; color: string; alignRight?: boolean }) {
  return (
    <div className={`${PANEL} px-3 py-2 sm:px-4 ${alignRight ? 'text-right' : ''}`}>
      <span className="text-[11px] font-black uppercase tracking-wider text-[#7F4F24] sm:text-sm">{label}</span>
      <div className={`mt-1 flex gap-1.5 sm:gap-2 ${alignRight ? 'justify-end' : ''}`}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="relative h-6 w-6 border-3 border-black bg-[#b9ab8c] sm:h-8 sm:w-8">
            <div
              className={`absolute inset-0 transition-all duration-500 ease-out ${i < hp ? 'scale-100' : 'scale-0 rotate-45'}`}
              style={{ backgroundColor: color, boxShadow: 'inset 3px 3px 0 rgba(255,255,255,.35), inset -3px -3px 0 rgba(0,0,0,.25)' }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LanguageToggle({ language, disabled, onChange }: { language: SupportedLanguage; disabled: boolean; onChange: (language: SupportedLanguage) => void }) {
  return (
    <div className="flex gap-2">
      {(['ES', 'EN'] as SupportedLanguage[]).map((lang) => (
        <button
          key={lang}
          onClick={() => onChange(lang)}
          disabled={disabled}
          aria-pressed={language === lang}
          className={`border-2 border-black px-3 py-1 text-xs font-black transition-all sm:text-sm ${
            language === lang ? 'bg-black text-white' : 'bg-white text-black hover:bg-gray-100'
          } cursor-pointer disabled:cursor-default disabled:opacity-50`}
        >
          {lang}
        </button>
      ))}
    </div>
  );
}

export function SoundToggle() {
  const muted = useSyncExternalStore(audio.subscribe, () => audio.muted, () => false);
  return (
    <button
      onClick={() => audio.setMuted(!muted)}
      aria-pressed={muted}
      aria-label={muted ? 'Turn sound on' : 'Mute sound'}
      className="border-3 border-black bg-white px-3 py-2 text-xs font-black text-black shadow-[2px_2px_0px_0px_#000] hover:bg-gray-100 sm:text-sm cursor-pointer"
    >
      {muted ? '🔇' : '🔊'}
    </button>
  );
}
