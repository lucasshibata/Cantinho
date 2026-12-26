"use client";

import { playClip, stopClips } from "@party-games/ui";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  VOICE_CHANNELS,
  announcementPlan,
  notYetPlan,
  shoutPlan,
  type AnnouncementPlan,
} from "./voice-clips";

/*
 * Voz da TV: só o locutor gravado (`voice-clips.ts`), uma fala de cada vez. Só apresentação: as
 * preferências ficam no localStorage da TV (não são estado do jogo).
 */

export interface VoiceSettings {
  enabled: boolean;
  /** 0 a 1. */
  volume: number;
  /** Frases do bingo tradicional (`phrases.ts`). */
  traditional: boolean;
}

export const DEFAULT_VOICE: VoiceSettings = { enabled: true, volume: 1, traditional: true };

const STORAGE_KEY = "pg:bingo:voice";

/** Lê as preferências salvas, completando o que faltar com o padrão. */
export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE;
    const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_VOICE.enabled,
      volume:
        typeof parsed.volume === "number"
          ? Math.min(1, Math.max(0, parsed.volume))
          : DEFAULT_VOICE.volume,
      traditional:
        typeof parsed.traditional === "boolean" ? parsed.traditional : DEFAULT_VOICE.traditional,
    };
  } catch {
    return DEFAULT_VOICE;
  }
}

/** Preferências de voz com persistência. */
export function useVoiceSettings(): [VoiceSettings, (patch: Partial<VoiceSettings>) => void] {
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_VOICE);
  useEffect(() => setSettings(loadVoiceSettings()), []);
  const update = useCallback((patch: Partial<VoiceSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* sem localStorage: vale só nesta aba */
      }
      return next;
    });
  }, []);
  return [settings, update];
}

/** Termina a fala atual (null: a TV está calada). */
let speakingTimer: number | null = null;
/** Falas esperando a atual terminar. */
let waiting: AnnouncementPlan[] = [];
/* Estado de fala observável (o papagaio "anuncia" enquanto a TV fala). */
const speakingListeners = new Set<() => void>();
const notifySpeaking = () => speakingListeners.forEach((l) => l());

/** true enquanto a TV está falando. */
export function useSpeaking(): boolean {
  return useSyncExternalStore(
    (listener) => {
      speakingListeners.add(listener);
      return () => speakingListeners.delete(listener);
    },
    () => speakingTimer !== null,
    () => false,
  );
}

function play({ clips, duration }: AnnouncementPlan): void {
  for (const clip of clips) playClip(clip);
  speakingTimer = window.setTimeout(() => {
    speakingTimer = null;
    const next = waiting.shift();
    if (next) play(next);
    else notifySpeaking();
  }, duration * 1000);
  notifySpeaking();
}

/** Toca agora, ou quando a TV terminar o que está falando. */
function enqueue(plan: AnnouncementPlan): void {
  if (speakingTimer !== null) waiting.push(plan);
  else play(plan);
}

/** Anuncia a bolinha, cortando o que a TV estiver falando. */
export function announceBall(n: number, settings: VoiceSettings): void {
  if (!settings.enabled) return;
  stopSpeaking();
  play(announcementPlan(n, settings));
}

/** "Ainda não, amigo! Faltam 3 números!" */
export function announceNotYet(missing: number, settings: VoiceSettings): void {
  const plan = notYetPlan(missing, settings.volume);
  if (settings.enabled && plan) enqueue(plan);
}

/** Grita "BINGO!". */
export function announceShout(settings: VoiceSettings): void {
  if (settings.enabled) enqueue(shoutPlan(settings.volume));
}

export function stopSpeaking(): void {
  if (speakingTimer !== null) window.clearTimeout(speakingTimer);
  speakingTimer = null;
  waiting = [];
  for (const channel of VOICE_CHANNELS) stopClips(channel);
  notifySpeaking();
}
