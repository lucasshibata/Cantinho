"use client";

import { useEffect, useState } from "react";

const TICK_MS = 100;

export interface CountdownInput {
  /** Tela atual: quando muda, o contador recomeça. */
  step: number;
  remainingMs: number;
  paused: boolean;
}

export interface Countdown {
  step: number;
  paused: boolean;
  /** Congelado: quanto falta. Andando: instante (relógio local) em que zera. */
  value: number;
}

export function msLeft(countdown: Countdown, now: number): number {
  return Math.max(0, countdown.paused ? countdown.value : countdown.value - now);
}

/** Aplica uma view nova. Na mesma tela o tempo mostrado nunca volta a subir. */
export function syncCountdown(
  previous: Countdown | null,
  { step, remainingMs, paused }: CountdownInput,
  now: number,
): Countdown {
  const left = previous?.step === step ? Math.min(msLeft(previous, now), remainingMs) : remainingMs;
  return { step, paused, value: paused ? left : now + left };
}

/** Milissegundos restantes, descendo no relógio local entre as views do servidor. */
export function useCountdown({ step, remainingMs, paused }: CountdownInput): number {
  const [state, setState] = useState<{ step: number; left: number } | null>(null);
  const [memory] = useState<{ current: Countdown | null }>(() => ({ current: null }));

  useEffect(() => {
    const countdown = syncCountdown(
      memory.current,
      { step, remainingMs, paused },
      performance.now(),
    );
    memory.current = countdown;
    const update = () => setState({ step, left: msLeft(countdown, performance.now()) });
    update();
    if (paused) return;
    const id = window.setInterval(update, TICK_MS);
    return () => window.clearInterval(id);
  }, [memory, step, remainingMs, paused]);

  return state?.step === step ? state.left : remainingMs;
}
