import { useEffect, useRef } from 'react';
import { useDuelStore } from '../stores/useDuelStore';

interface UseDuelDirectorProps {
  baseOpponentReactionMs?: number;
}

export function useDuelDirector({ baseOpponentReactionMs = 3000 }: UseDuelDirectorProps = {}) {
  const phase = useDuelStore((s) => s.phase);
  const round = useDuelStore((s) => s.round);
  const triggerDraw = useDuelStore((s) => s.triggerDraw);
  const setCountdown = useDuelStore((s) => s.setCountdown);
  const resolveOpponentShot = useDuelStore((s) => s.resolveOpponentShot);

  const opponentDrawTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Standoff countdown sequence (1... 2... 3... DRAW!)
  useEffect(() => {
    if (phase !== 'STANDOFF') return;

    setCountdown(1);

    const timer1 = setTimeout(() => {
      setCountdown(2);
    }, 850);

    const timer2 = setTimeout(() => {
      setCountdown(3);
    }, 1700);

    const timer3 = setTimeout(() => {
      setCountdown(null);
      triggerDraw();
    }, 2550);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [phase, setCountdown, triggerDraw]);

  // 2. Opponent reaction timer: scales down aggressively by round
  useEffect(() => {
    if (phase !== 'DRAW') return;

    // Difficulty curve: 15% faster reaction per round
    const reactionTime = Math.max(
      1000,
      baseOpponentReactionMs - (round - 1) * 450
    );

    opponentDrawTimerRef.current = setTimeout(() => {
      resolveOpponentShot();
    }, reactionTime);

    return () => {
      if (opponentDrawTimerRef.current) clearTimeout(opponentDrawTimerRef.current);
    };
  }, [phase, round, baseOpponentReactionMs, resolveOpponentShot]);
}
