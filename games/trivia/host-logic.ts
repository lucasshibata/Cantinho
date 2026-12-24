import type { SoundCue } from "@party-games/ui";
import type { GameEvent, HostInput, HostView, RankingEntry } from "./types";

/** O que a tecla Espaço (e o botão principal) faz em cada tela; null = nada. */
export function mainAction(view: HostView): HostInput | null {
  switch (view.phase) {
    case "round_intro":
    case "reveal":
    case "leaderboard":
    case "round_ranking":
      return { type: "advance", step: view.step };
    case "reading":
    case "answering":
      return view.paused ? { type: "resume" } : null;
    default:
      return null;
  }
}

export interface PodiumStep {
  rank: number;
  entries: RankingEntry[];
}

/** Um degrau por posição até a 3ª; empatados dividem o degrau (1, 1, 3 não tem 2º). */
export function podiumSteps(ranking: readonly RankingEntry[]): PodiumStep[] {
  return [1, 2, 3].flatMap((rank) => {
    const entries = ranking.filter((entry) => entry.rank === rank);
    return entries.length > 0 ? [{ rank, entries }] : [];
  });
}

const EVENT_CUES: Record<GameEvent["type"], SoundCue> = {
  quiz_loaded: "plim",
  quiz_rejected: "wrong",
  round_intro: "levelUp",
  question: "turn",
  options: "whoosh",
  answered: "tap",
  reveal: "match",
  ranking: "scoreboard",
  paused: "levelDown",
  resumed: "serve",
  final: "win",
};

export function cueFor(event: unknown): SoundCue | null {
  if (typeof event !== "object" || event === null || !("type" in event)) return null;
  const { type } = event;
  return typeof type === "string" && Object.hasOwn(EVENT_CUES, type)
    ? EVENT_CUES[type as GameEvent["type"]]
    : null;
}

export const URGENT_SECONDS = 5;

/** Segundo que merece um tique (os últimos 5), ou null. */
export function tickSecond(view: HostView, leftMs: number): number | null {
  if (view.phase !== "answering" || view.paused) return null;
  const seconds = Math.ceil(leftMs / 1000);
  return seconds >= 1 && seconds <= URGENT_SECONDS ? seconds : null;
}
