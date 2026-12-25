'use client';

import { useEffect, useRef, useState } from 'react';
import { audio } from '@/features/stage/audio';
import type { GameMode, WesternScene } from '@/features/stage/westernScene';

/** The 3D town behind the menu and every game mode. It outlives them, so switching never reloads the scene. */
export function GameStage({ mode, aside }: { mode: GameMode; /** Whether a panel covers part of the menu. */ aside: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<WesternScene | null>(null);
  const modeRef = useRef(mode);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    modeRef.current = mode;
    sceneRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => sceneRef.current?.setAside(aside), [aside]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    // A canvas can't get a second WebGL context after its first is released, so each mount brings its own.
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full';
    host.appendChild(canvas);

    import('@/features/stage/westernScene')
      .then(({ WesternScene }) => {
        if (cancelled) return;
        const scene = new WesternScene(canvas, host);
        scene.setMode(modeRef.current);
        sceneRef.current = scene;
        setStatus('ready');
      })
      .catch((error) => {
        console.error('The 3D stage could not start', error);
        if (!cancelled) setStatus('failed');
      });

    audio.preload();
    window.addEventListener('pointerdown', audio.unlock);
    window.addEventListener('keydown', audio.unlock);
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', audio.unlock);
      window.removeEventListener('keydown', audio.unlock);
      sceneRef.current?.dispose();
      sceneRef.current = null;
      canvas.remove();
    };
  }, []);

  return (
    <div ref={hostRef} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[#2a1a22]">
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#2a1a22] font-mono text-sm font-black uppercase tracking-[0.3em] text-[#FAF0CA] transition-opacity duration-1000 ${
          status === 'ready' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {status === 'failed' ? 'This browser has WebGL turned off' : 'Riding into town…'}
      </div>
    </div>
  );
}
