"use client";

import { useCallback, useEffect, useState } from "react";

export type SoundCue = "join" | "start" | "scoreboard";

interface Note {
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
}

export const cues: Record<SoundCue, readonly Note[]> = {
  join: [
    { freq: 660, start: 0, duration: 0.09, type: "triangle" },
    { freq: 990, start: 0.09, duration: 0.14, type: "triangle" },
  ],
  start: [
    { freq: 392, start: 0, duration: 0.12, type: "square" },
    { freq: 523, start: 0.12, duration: 0.12, type: "square" },
    { freq: 659, start: 0.24, duration: 0.12, type: "square" },
    { freq: 784, start: 0.36, duration: 0.3, type: "square" },
  ],
  scoreboard: [
    { freq: 523, start: 0, duration: 0.14, type: "triangle" },
    { freq: 659, start: 0.14, duration: 0.14, type: "triangle" },
    { freq: 784, start: 0.28, duration: 0.14, type: "triangle" },
    { freq: 1046, start: 0.42, duration: 0.4, type: "triangle" },
  ],
};

const MUTE_KEY = "pg:host:muted";

let context: AudioContext | null = null;
let muted = false;
const muteListeners = new Set<() => void>();

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context ??= new Ctor();
  return context;
}

/** Call from a user gesture so the browser allows audio later. */
export function unlockAudio(): void {
  void getContext()
    ?.resume()
    .catch(() => undefined);
}

export function playCue(cue: SoundCue): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx || ctx.state === "closed") return;
  void ctx.resume().catch(() => undefined);
  const now = ctx.currentTime;
  for (const note of cues[cue]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type ?? "sine";
    osc.frequency.value = note.freq;
    gain.gain.setValueAtTime(0.0001, now + note.start);
    gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + note.start);
    osc.stop(now + note.start + note.duration + 0.05);
  }
}

/** Mute state persisted in localStorage. */
export function useMuted(): { muted: boolean; toggle: () => void } {
  const [value, setValue] = useState(false);

  useEffect(() => {
    const sync = () => setValue(muted);
    try {
      muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      /* ignore */
    }
    muteListeners.add(sync);
    sync();
    return () => {
      muteListeners.delete(sync);
    };
  }, []);

  const toggle = useCallback(() => {
    muted = !muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    muteListeners.forEach((listener) => listener());
  }, []);

  return { muted: value, toggle };
}
