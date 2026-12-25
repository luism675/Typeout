/** How charged the player's Stand is. Full, it becomes the button that stops time, for whoever has no space bar. */
export function StandGauge({ charge, full, stopped, onRelease }: { charge: number; full: number; stopped: boolean; onRelease: () => void }) {
  const ready = charge >= full && !stopped;
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={onRelease}
      // keeps the focus, and the phone's keyboard, on the word
      onPointerDown={(event) => event.preventDefault()}
      aria-label={stopped ? 'Time is stopped' : ready ? 'Stand ready: press space to stop time' : `Stand ${Math.round((charge / full) * 100)}% charged`}
      className={`pointer-events-auto flex w-full items-center gap-2 border-3 border-black px-2 py-1 font-black uppercase text-black shadow-[3px_3px_0px_0px_#000] ${
        ready ? 'stand-ready cursor-pointer bg-[#FFD166]' : stopped ? 'bg-[#8ef6ff]' : 'bg-[#FAF0CA]'
      }`}
    >
      <span className="text-[10px] sm:text-xs">Stand</span>
      <span className="relative h-3 flex-1 border-2 border-black bg-[#b9ab8c]">
        <span
          className="absolute inset-0 origin-left bg-[#9a3dff] transition-transform duration-150"
          style={{ transform: `scaleX(${charge / full})` }}
        />
      </span>
      <span className="min-w-32 text-right text-[10px] sm:text-xs">{stopped ? 'Time stopped!' : ready ? '[Space] Stop time' : `${charge} / ${full}`}</span>
    </button>
  );
}
