import { useEffect, useRef } from 'react';
import { TIME_STOP_SECONDS } from '@/features/stand/stand';
import { getFinisherSeconds } from '../finisher';
import { getIntroSeconds } from '../intro';
import { SWAP_AT } from '../rivals';
import { useDuelStore } from '../stores/useDuelStore';
import { getRival, useRivalStore } from '../stores/useRivalStore';
import { playScene } from './playScene';

export function useDuelDirector() {
  const phase = useDuelStore((s) => s.phase);
  const round = useDuelStore((s) => s.round);
  const winner = useDuelStore((s) => s.winner);
  const drawMs = useDuelStore((s) => s.drawMs);
  const timeStopped = useDuelStore((s) => s.timeStopped);
  const targetWord = useDuelStore((s) => s.targetWord);
  const swapped = useDuelStore((s) => s.swapped);
  const swapWord = useDuelStore((s) => s.swapWord);
  const cheats = useRivalStore((s) => getRival(s.rivalId).tricks.includes('SWAP'));
  const resumeTime = useDuelStore((s) => s.resumeTime);
  const beginStandoff = useDuelStore((s) => s.beginStandoff);
  const endFinisher = useDuelStore((s) => s.endFinisher);
  const triggerDraw = useDuelStore((s) => s.triggerDraw);
  const setCountdown = useDuelStore((s) => s.setCountdown);
  const resolveOpponentShot = useDuelStore((s) => s.resolveOpponentShot);

  // 0. The scenes: each round's intro, and the finisher once the match is decided
  useEffect(() => {
    if (phase === 'INTRO') return playScene(getIntroSeconds(round), beginStandoff);
    if (phase === 'FINISHER' && winner) return playScene(getFinisherSeconds(winner), endFinisher);
  }, [phase, round, winner, beginStandoff, endFinisher]);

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

  // 2. The outlaw fires as soon as the gun is out; stopped time holds the draw where it was,
  // and a switched word starts it over
  const drawLeft = useRef<{ word: string; ms: number } | null>(null);
  useEffect(() => {
    if (phase !== 'DRAW') {
      drawLeft.current = null;
      return;
    }
    if (timeStopped) {
      const timer = setTimeout(resumeTime, TIME_STOP_SECONDS * 1000);
      return () => clearTimeout(timer);
    }
    const left = drawLeft.current?.word === targetWord ? drawLeft.current.ms : drawMs;
    const since = performance.now();
    const timer = setTimeout(resolveOpponentShot, left);
    const swapTimer = cheats && !swapped ? setTimeout(swapWord, Math.max(0, left - drawMs * (1 - SWAP_AT))) : undefined;
    return () => {
      clearTimeout(timer);
      clearTimeout(swapTimer);
      drawLeft.current = { word: targetWord, ms: Math.max(0, left - (performance.now() - since)) };
    };
  }, [phase, drawMs, targetWord, swapped, cheats, timeStopped, resumeTime, resolveOpponentShot, swapWord]);
}
