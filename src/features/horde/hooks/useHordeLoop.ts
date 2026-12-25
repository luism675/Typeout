import { useEffect, useRef } from 'react';
import { useHordeStore } from '../stores/useHordeStore';

export function useHordeLoop() {
  const isPlaying = useHordeStore((s) => s.isPlaying);
  const isGameOver = useHordeStore((s) => s.isGameOver);
  const updatePositions = useHordeStore((s) => s.updatePositions);
  const spawnEnemy = useHordeStore((s) => s.spawnEnemy);

  const lastTimeRef = useRef<number>(performance.now());
  const spawnTimerRef = useRef<number>(0);

  useEffect(() => {
    if (!isPlaying || isGameOver) return;

    lastTimeRef.current = performance.now();
    let animId: number;

    const tick = (now: number) => {
      const deltaSec = Math.min((now - lastTimeRef.current) / 1000, 0.1); // clamp delta
      lastTimeRef.current = now;

      // Update positions of existing enemies
      updatePositions(deltaSec);

      // Handle spawn timer (every 2.2 seconds); nobody walks in while time is stopped
      if (useHordeStore.getState().timeStop === 0) spawnTimerRef.current += deltaSec;
      if (spawnTimerRef.current >= 2.2) {
        spawnEnemy();
        spawnTimerRef.current = 0;
      }

      animId = requestAnimationFrame(tick);
    };

    // Initial enemy spawn
    spawnEnemy();
    animId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animId);
  }, [isPlaying, isGameOver, updatePositions, spawnEnemy]);
}
