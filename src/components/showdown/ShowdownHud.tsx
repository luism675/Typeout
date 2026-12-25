import type { ReactNode } from 'react';
import { PANEL } from '@/components/stage/HudPieces';
import type { Blow } from '@/features/showdown/useShowdownStore';

/** Something that fills up or runs out from one frame to the next. */
export function TimeBar({ label, share, color }: { label?: string; share: number; color: string }) {
  return (
    <div className="mt-1 flex items-center gap-2">
      {label && <span className="text-[10px] font-black uppercase text-[#7F4F24] sm:text-xs">{label}</span>}
      <span className="relative h-3 flex-1 border-2 border-black bg-[#b9ab8c]">
        <span className="absolute inset-0 origin-left" style={{ transform: `scaleX(${share})`, backgroundColor: color }} />
      </span>
    </div>
  );
}

interface HealthBarProps {
  name: string;
  hp: number;
  max: number;
  /** The last thing that hurt them, to be shown as a number. */
  blow: Blow | null;
  alignRight?: boolean;
  children?: ReactNode;
}

export function HealthBar({ name, hp, max, blow, alignRight = false, children }: HealthBarProps) {
  const share = hp / max;
  return (
    <div className={`${PANEL} relative min-w-0 max-w-md flex-1 px-2 py-2 text-black sm:px-4`}>
      <div className={`flex justify-between gap-2 text-[11px] font-black uppercase sm:text-sm ${alignRight ? 'flex-row-reverse' : ''}`}>
        <span className="truncate">{name}</span>
        <span>{Math.ceil(hp)}</span>
      </div>
      <div className="relative mt-1 h-5 border-3 border-black bg-[#4a1520] sm:h-6">
        {/* what was just lost lingers for a moment behind the bar */}
        {['bg-white transition-transform duration-700 delay-150', share > 0.3 ? 'bg-[#2B9348]' : 'bg-[#D90429]'].map((look) => (
          <span key={look.startsWith('bg-white') ? 'lost' : 'left'} className={`absolute inset-0 ${alignRight ? 'origin-right' : 'origin-left'} ${look}`} style={{ transform: `scaleX(${share})` }} />
        ))}
      </div>
      {children}
      {blow && (
        <span
          key={blow.id}
          aria-hidden
          className={`damage pointer-events-none absolute top-full mt-3 text-3xl font-black italic text-[#FFD166] [text-shadow:3px_3px_0_#000,-1px_-1px_0_#000] sm:text-5xl ${alignRight ? 'right-6' : 'left-6'}`}
        >
          -{blow.damage}
        </span>
      )}
    </div>
  );
}

interface AbilityButtonProps {
  hotkey: string;
  name: string;
  /** 0…1 */
  charge: number;
  color: string;
  busy: boolean;
  onCast: () => void;
}

export function AbilityButton({ hotkey, name, charge, color, busy, onCast }: AbilityButtonProps) {
  const ready = charge >= 1 && !busy;
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={(event) => {
        onCast();
        event.currentTarget.blur();
      }}
      aria-label={`${name}, ${Math.round(charge * 100)}%`}
      className={`pointer-events-auto relative overflow-hidden border-3 border-black px-2 py-2 text-left font-black uppercase text-black shadow-[4px_4px_0px_0px_#000] ${
        ready ? 'stand-ready cursor-pointer bg-[#FFD166]' : 'bg-[#FAF0CA]'
      }`}
    >
      {!ready && <span className="absolute inset-0 origin-left opacity-35 transition-transform duration-150" style={{ transform: `scaleX(${charge})`, backgroundColor: color }} />}
      <span className="relative flex items-center gap-2 text-[11px] sm:text-sm">
        <kbd className="bg-black px-2 py-0.5 text-white">{hotkey}</kbd>
        <span className="truncate">{name}</span>
      </span>
    </button>
  );
}
