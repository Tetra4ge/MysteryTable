"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UseCountdownOptions {
  revealAt: string | null | undefined;
  serverTime?: string | null;
  isRevealed: boolean;
  onReachZero?: () => void;
}

export interface UseCountdownResult {
  hours: string;
  minutes: string;
  seconds: string;
  formatted: string;
  totalSecondsRemaining: number;
  isWarping: boolean;
  triggerVisualWarp: () => void;
}

function computeSecondsRemaining(
  revealAt: string | null | undefined,
  offsetMs: number
): number {
  if (!revealAt) return 0;
  const targetMs = new Date(revealAt).getTime();
  if (Number.isNaN(targetMs)) return 0;
  const serverNowMs = Date.now() + offsetMs;
  return Math.max(0, Math.floor((targetMs - serverNowMs) / 1000));
}

export function useCountdown({
  revealAt,
  serverTime,
  isRevealed,
  onReachZero,
}: UseCountdownOptions): UseCountdownResult {
  // Server clock minus browser clock; a ref because only the timer reads it.
  const offsetMsRef = useRef(0);

  const [totalSeconds, setTotalSeconds] = useState<number>(() =>
    computeSecondsRemaining(revealAt, 0)
  );
  const [isWarping, setIsWarping] = useState(false);

  const hasTriggeredRef = useRef(false);
  const onReachZeroRef = useRef(onReachZero);

  useEffect(() => {
    onReachZeroRef.current = onReachZero;
  });

  useEffect(() => {
    if (!serverTime) return;
    const parsed = new Date(serverTime).getTime();
    if (!Number.isNaN(parsed)) {
      offsetMsRef.current = parsed - Date.now();
    }
  }, [serverTime]);

  useEffect(() => {
    hasTriggeredRef.current = false;
    if (isRevealed) return;

    const update = () => {
      const next = computeSecondsRemaining(revealAt, offsetMsRef.current);
      setTotalSeconds(next);
      if (next === 0 && !hasTriggeredRef.current) {
        hasTriggeredRef.current = true;
        onReachZeroRef.current?.();
      }
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
    // serverTime restarts the timer, so a fresh clock can re-fire onReachZero.
  }, [revealAt, serverTime, isRevealed]);

  const triggerVisualWarp = useCallback(() => {
    setIsWarping(true);
    setTotalSeconds(0);
  }, []);

  const remaining = isRevealed ? 0 : totalSeconds;
  const hrs = Math.floor(remaining / 3600);
  const mins = Math.floor((remaining % 3600) / 60);
  const secs = remaining % 60;

  const hours = String(hrs).padStart(2, "0");
  const minutes = String(mins).padStart(2, "0");
  const seconds = String(secs).padStart(2, "0");

  return {
    hours,
    minutes,
    seconds,
    formatted: `${hours}:${minutes}:${seconds}`,
    totalSecondsRemaining: remaining,
    isWarping: isWarping && !isRevealed,
    triggerVisualWarp,
  };
}
