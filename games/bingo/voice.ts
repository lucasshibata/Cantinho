"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/*
 * Voz da TV (Web Speech API). Só apresentação: o texto vem de `speech-text.ts` e as
 * preferências ficam no localStorage da TV (não são estado do jogo).
 */

export interface VoiceSettings {
  enabled: boolean;
  /** 0 a 1. */
  volume: number;
  /** Velocidade da fala, 0,6 a 1,4. */
  rate: number;
  /** Voz escolhida (`voiceURI`), ou null para a primeira pt-BR. */
  voiceURI: string | null;
  /** Frases do bingo tradicional (`phrases.ts`). */
  traditional: boolean;
  /** Repete o número em dígitos ("cinquenta e dois... cinco, dois"). */
  repeatDigits: boolean;
}

export const DEFAULT_VOICE: VoiceSettings = {
  enabled: true,
  volume: 1,
  rate: 0.95,
  voiceURI: null,
  traditional: true,
  repeatDigits: true,
};

export const RATE_MIN = 0.6;
export const RATE_MAX = 1.4;

const STORAGE_KEY = "pg:bingo:voice";

/** Lê as preferências salvas, completando o que faltar com o padrão. */
export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE;
    const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : DEFAULT_VOICE.enabled,
      volume: typeof parsed.volume === "number" ? clamp(parsed.volume, 0, 1) : DEFAULT_VOICE.volume,
      rate:
        typeof parsed.rate === "number" ? clamp(parsed.rate, RATE_MIN, RATE_MAX) : DEFAULT_VOICE.rate,
      voiceURI: typeof parsed.voiceURI === "string" ? parsed.voiceURI : null,
      traditional:
        typeof parsed.traditional === "boolean" ? parsed.traditional : DEFAULT_VOICE.traditional,
      repeatDigits:
        typeof parsed.repeatDigits === "boolean" ? parsed.repeatDigits : DEFAULT_VOICE.repeatDigits,
    };
  } catch {
    return DEFAULT_VOICE;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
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

export function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

const isPtBr = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase() === "pt-br";
const isPt = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().startsWith("pt");

/** Vozes em português, pt-BR primeiro. */
export function portugueseVoices(all: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return all.filter(isPt).sort((a, b) => Number(isPtBr(b)) - Number(isPtBr(a)));
}

export type VoiceStatus = "loading" | "ready" | "no-voice" | "unsupported";

/**
 * Vozes em português do navegador. Elas carregam de forma assíncrona (evento `voiceschanged`);
 * se nada aparecer em ~2 s, o status vira "no-voice" (o jogo segue só com a tela).
 */
export function usePortugueseVoices(): { voices: SpeechSynthesisVoice[]; status: VoiceStatus } {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [status, setStatus] = useState<VoiceStatus>("loading");

  useEffect(() => {
    if (!speechSupported()) {
      setStatus("unsupported");
      return;
    }
    const synth = window.speechSynthesis;
    const load = () => {
      const pt = portugueseVoices(synth.getVoices());
      setVoices(pt);
      if (pt.length > 0) setStatus("ready");
    };
    load();
    synth.addEventListener("voiceschanged", load);
    const giveUp = window.setTimeout(() => {
      setStatus((s) => (s === "loading" ? "no-voice" : s));
    }, 2000);
    return () => {
      synth.removeEventListener("voiceschanged", load);
      window.clearTimeout(giveUp);
    };
  }, []);

  return { voices, status };
}

/* Estado de fala observável (o papagaio "anuncia" enquanto a TV fala). */
const speakingNow = new Set<SpeechSynthesisUtterance>();
const speakingListeners = new Set<() => void>();
const notifySpeaking = () => speakingListeners.forEach((l) => l());

function finishUtterance(utterance: SpeechSynthesisUtterance): void {
  if (speakingNow.delete(utterance)) notifySpeaking();
}

/** true enquanto a TV está falando (ou com fala na fila). */
export function useSpeaking(): boolean {
  return useSyncExternalStore(
    (listener) => {
      speakingListeners.add(listener);
      return () => speakingListeners.delete(listener);
    },
    () => speakingNow.size > 0,
    () => false,
  );
}

/**
 * Fala o texto com as preferências. `interrupt` (padrão) corta o que estiver falando; sem ele,
 * a fala entra na fila (ex.: um BINGO gritado logo depois de uma bolinha).
 */
export function speak(
  text: string,
  settings: VoiceSettings,
  voices: readonly SpeechSynthesisVoice[],
  interrupt = true,
): void {
  if (!settings.enabled || !speechSupported() || voices.length === 0) return;
  const synth = window.speechSynthesis;
  if (interrupt) {
    synth.cancel();
    if (speakingNow.size > 0) {
      speakingNow.clear();
      notifySpeaking();
    }
  }
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = voices.find((v) => v.voiceURI === settings.voiceURI) ?? voices[0];
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? "pt-BR";
  utterance.volume = settings.volume;
  utterance.rate = settings.rate;
  utterance.onstart = () => {
    speakingNow.add(utterance);
    notifySpeaking();
  };
  utterance.onend = () => finishUtterance(utterance);
  utterance.onerror = () => finishUtterance(utterance);
  speakingNow.add(utterance);
  notifySpeaking();
  // Rede de segurança: alguns navegadores não disparam `onend`.
  window.setTimeout(() => finishUtterance(utterance), 20_000);
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (!speechSupported()) return;
  window.speechSynthesis.cancel();
  speakingNow.clear();
  notifySpeaking();
}

/**
 * Libera a voz num gesto do usuário (política de autoplay: alguns navegadores, como o Safari,
 * só falam depois de uma fala iniciada por um clique). Fala um texto vazio, sem som.
 */
export function unlockSpeech(): void {
  if (!speechSupported()) return;
  const utterance = new SpeechSynthesisUtterance("");
  utterance.volume = 0;
  window.speechSynthesis.speak(utterance);
}
