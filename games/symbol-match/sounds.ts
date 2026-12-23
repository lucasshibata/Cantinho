import type { SoundClip } from "@party-games/ui";
import type { HostView } from "./types";

/*
 * Sons da TV (`apps/web/public/par-perfeito/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/par-perfeito/sons/${name}.mp3`;

/** Um "achou!" corta o anterior: dois acertos seguidos não se embolam. */
const FOUND = "par-perfeito-achou";
/** A vitória corta o suspense do "por uma carta". */
const MOMENT = "par-perfeito";

/** Três variações, uma por vez: é o som que mais toca na partida. */
export const FOUND_SOUNDS = [
  { src: url("achou-1"), volume: 0.28, channel: FOUND },
  { src: url("achou-2"), volume: 0.3, channel: FOUND },
  { src: url("achou-3"), volume: 3.6, channel: FOUND },
] as const satisfies readonly SoundClip[];

export const SOUNDS = {
  card: { src: url("carta"), volume: 1.5, offset: 0.14 },
  wrong: { src: url("errou"), volume: 0.4 },
  lastCard: { src: url("por-uma"), volume: 0.5, delay: 0.45, channel: MOMENT },
  go: { src: url("valendo"), volume: 1.1, channel: MOMENT },
  win: { src: url("vitoria"), volume: 0.7, delay: 0.15, channel: MOMENT },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = [...FOUND_SOUNDS, ...Object.values(SOUNDS)].map(
  (clip) => clip.src,
);

export type SoundState = Pick<HostView, "phase" | "players" | "lastMatch">;

/**
 * Sons da mudança entre dois estados da partida. Lidos da view, e não dos eventos, porque "valendo!"
 * e "por uma carta" não têm evento e o acerto final chega junto com o fim do jogo.
 */
export function soundsFor(before: SoundState, now: SoundState): SoundClip[] {
  if (before.phase === "ready" && now.phase === "playing") return [SOUNDS.go];

  const previous = new Map(before.players.map((p) => [p.playerId, p]));
  const seq = now.lastMatch?.seq ?? 0;
  const matched = seq > (before.lastMatch?.seq ?? 0);
  if (now.phase === "final") {
    if (before.phase === "final") return [];
    return matched ? [SOUNDS.card, SOUNDS.win] : [SOUNDS.win];
  }

  const clips: SoundClip[] = [];
  if (matched) {
    clips.push(SOUNDS.card, FOUND_SOUNDS[seq % FOUND_SOUNDS.length] ?? FOUND_SOUNDS[0]);
    if (now.players.some((p) => p.cardsLeft === 1 && (previous.get(p.playerId)?.cardsLeft ?? 0) > 1)) {
      clips.push(SOUNDS.lastCard);
    }
  }
  if (now.players.some((p) => p.lockedOut && previous.get(p.playerId)?.lockedOut === false)) {
    clips.push(SOUNDS.wrong);
  }
  return clips;
}
