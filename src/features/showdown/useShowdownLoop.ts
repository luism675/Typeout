import { useEffect } from 'react';
import { playScene } from '@/features/duel/hooks/playScene';
import { getFinisherSeconds } from '@/features/duel/finisher';
import { getIntroSeconds } from '@/features/duel/intro';
import { useShowdownStore } from './useShowdownStore';

/** Runs the showdown's scenes and its clock, which stands still while `paused`. */
export function useShowdownLoop(paused: boolean) {
  const phase = useShowdownStore((s) => s.phase);
  const winner = useShowdownStore((s) => s.winner);
  const beginFight = useShowdownStore((s) => s.beginFight);
  const endFinisher = useShowdownStore((s) => s.endFinisher);
  const tick = useShowdownStore((s) => s.tick);
  const running = !paused && (phase === 'FIGHT' || phase === 'ULTIMATE' || phase === 'FATALITY');

  useEffect(() => {
    if (phase === 'INTRO') return playScene(getIntroSeconds(1), beginFight);
    if (phase === 'FINISHER' && winner) return playScene(getFinisherSeconds(winner), endFinisher);
  }, [phase, winner, beginFight, endFinisher]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      tick(Math.min((now - last) / 1000, 0.1));
      last = now;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, tick]);
}
