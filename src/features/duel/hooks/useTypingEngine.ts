import { useState, useRef, useEffect, useCallback } from 'react';
import { DuelTelemetry } from '../stores/useDuelStore';

interface UseTypingEngineProps {
  targetWord: string;
  isDuelActive: boolean;
  onSuccess: (telemetry: DuelTelemetry) => void;
  onMismatch?: () => void;
}

export function useTypingEngine({
  targetWord,
  isDuelActive,
  onSuccess,
  onMismatch,
}: UseTypingEngineProps) {
  const [typedInput, setTypedInput] = useState<string>('');
  const [isJammed, setIsJammed] = useState<boolean>(false);

  // High-frequency telemetry references (zero re-render overhead)
  const startTimeRef = useRef<number | null>(null);
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);
  const comboRef = useRef<number>(0);

  const resetEngine = useCallback(() => {
    setTypedInput('');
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
    if (!isDuelActive) {
      resetEngine();
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore functional and modifier keys
      if (event.ctrlKey || event.metaKey || event.altKey || event.key.length > 1) {
        return;
      }

      if (isJammed) return;

      if (!startTimeRef.current) {
        startTimeRef.current = performance.now();
      }

      totalKeystrokesRef.current += 1;
      const key = event.key.toUpperCase();
      const expectedChar = targetWord[typedInput.length];

      if (key === expectedChar) {
        correctKeystrokesRef.current += 1;
        const nextInput = typedInput + key;
        setTypedInput(nextInput);

        if (nextInput === targetWord) {
          comboRef.current += 1;
          const telemetry = calculateTelemetry();
          onSuccess(telemetry);
          resetEngine();
        }
      } else {
        // Revolver jammed penalty: 250ms lockout
        setIsJammed(true);
        comboRef.current = 0;
        onMismatch?.();
        setTimeout(() => setIsJammed(false), 250);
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
    onMismatch,
    resetEngine,
  ]);

  return {
    typedInput,
    isJammed,
    combo: comboRef.current,
    resetEngine,
  };
}
