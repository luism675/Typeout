import { useState, useRef, useEffect, useCallback } from 'react';
import { DuelTelemetry } from '../stores/useDuelStore';

/** Keys still on their way to the old word when a rival switches it are let go, in milliseconds. */
export const SWAP_GRACE = 350;

/** Always the same object, so that resetting twice is not a change. */
const NOTHING_TYPED = { word: '', text: '' };

interface UseTypingEngineProps {
  targetWord: string;
  isDuelActive: boolean;
  onSuccess: (telemetry: DuelTelemetry) => void;
  /** Both are told which letter of the word was being typed. */
  onHit?: (index: number) => void;
  onMismatch?: (index: number) => void;
  /** How long a wrong key locks the hands, in milliseconds. */
  jamMs?: number;
  /** How long keys are let go after the word changes, in milliseconds. */
  graceMs?: number;
}

export function useTypingEngine({
  targetWord,
  isDuelActive,
  onSuccess,
  onHit,
  onMismatch,
  jamMs = 250,
  graceMs = SWAP_GRACE,
}: UseTypingEngineProps) {
  // kept with its word, so that a switched one starts from nothing
  const [typed, setTyped] = useState(NOTHING_TYPED);
  const typedInput = typed.word === targetWord ? typed.text : '';
  const [isJammed, setIsJammed] = useState<boolean>(false);

  // High-frequency telemetry references (zero re-render overhead)
  const startTimeRef = useRef<number | null>(null);
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const wordSinceRef = useRef<number>(0);

  const resetEngine = useCallback(() => {
    setTyped(NOTHING_TYPED);
    setIsJammed(false);
    startTimeRef.current = null;
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
  }, []);

  const calculateTelemetry = useCallback((): DuelTelemetry => {
    const elapsedSeconds = startTimeRef.current
      ? (performance.now() - startTimeRef.current) / 1000
      : 1;
    const elapsedMinutes = Math.max(elapsedSeconds / 60, 0.001);

    // Standard metric: 1 word = 5 characters
    const grossWpm = Math.round((correctKeystrokesRef.current / 5) / elapsedMinutes);
    const accuracy = totalKeystrokesRef.current > 0
      ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
      : 100;

    return {
      wpm: grossWpm,
      accuracy,
      combo: comboRef.current,
    };
  }, []);

  useEffect(() => {
    wordSinceRef.current = performance.now();
  }, [targetWord]);

  useEffect(() => {
    if (!isDuelActive) {
      resetEngine();
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore functional and modifier keys
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length > 1) {
        return;
      }

      // the space bar and the numbers let abilities out, and no word has them
      if (/[\d ]/.test(event.key) || isJammed || performance.now() - wordSinceRef.current < graceMs) return;

      if (!startTimeRef.current) {
        startTimeRef.current = performance.now();
      }

      totalKeystrokesRef.current += 1;
      const key = event.key.toUpperCase();
      const expectedChar = targetWord[typedInput.length];

      if (key === expectedChar) {
        correctKeystrokesRef.current += 1;
        const nextInput = typedInput + key;
        setTyped({ word: targetWord, text: nextInput });
        onHit?.(typedInput.length);

        if (nextInput === targetWord) {
          comboRef.current += 1;
          const telemetry = calculateTelemetry();
          onSuccess(telemetry);
          resetEngine();
        }
      } else {
        // Jammed weapon: locked out for a moment
        setIsJammed(true);
        comboRef.current = 0;
        onMismatch?.(typedInput.length);
        setTimeout(() => setIsJammed(false), jamMs);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isDuelActive,
    isJammed,
    targetWord,
    typedInput,
    calculateTelemetry,
    onSuccess,
    onHit,
    onMismatch,
    jamMs,
    graceMs,
    resetEngine,
  ]);

  return {
    typedInput,
    isJammed,
    combo: comboRef.current,
    resetEngine,
  };
}
