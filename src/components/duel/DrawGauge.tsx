/** How far the outlaw's hand has got on its way to the gun. Full means fired. */
export function DrawGauge({ drawMs, held }: { drawMs: number; held: boolean }) {
  return (
    <div className="mx-auto mb-3 flex max-w-md items-center gap-2" aria-hidden>
      <span className="text-[10px] font-black uppercase text-[#7F4F24] sm:text-xs">Outlaw</span>
      <div className="relative h-4 flex-1 border-3 border-black bg-[#b9ab8c]">
        <div className="draw-fill absolute inset-0" style={{ animationDuration: `${drawMs}ms`, animationPlayState: held ? 'paused' : 'running' }} />
      </div>
      <span className="text-[10px] font-black uppercase text-[#D90429] sm:text-xs">Bang!</span>
    </div>
  );
}
