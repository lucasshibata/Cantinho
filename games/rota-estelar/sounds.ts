import type { SoundClip } from "@party-games/ui";
import { LAST_ORBIT, PLANET, PORTAL, isSafe } from "./board";
import type { HostView, MoveOption, Outcome } from "./types";

/*
 * Sounds of the TV and of the tutorial (`apps/web/public/rota-estelar/sons/`), generated on
 * ElevenLabs. `volume` evens out the files, which came with very different levels, and `offset`
 * skips the silence at the start (both measured on the MP3s: changed a file, check the two).
 */

const url = (name: string) => `/rota-estelar/sons/${name}.mp3`;

export const SOUNDS = {
  start: { src: url("comeco"), volume: 0.46 },
  /** The hits begin 0.4 s after the offset, when the 3D die first touches the table. */
  roll: { src: url("dado"), volume: 2.7, offset: 0.15 },
  /** One square; quieter, because it repeats. */
  step: { src: url("passo"), volume: 0.18 },
  launch: { src: url("lancamento"), volume: 0.34 },
  capture: { src: url("captura"), volume: 0.5 },
  portal: { src: url("portal"), volume: 0.43 },
  tunnel: { src: url("tunel"), volume: 0.3 },
  safe: { src: url("estacao"), volume: 0.44 },
  stuck: { src: url("preso"), volume: 0.26 },
  thirdSix: { src: url("terceiro-6"), volume: 0.29 },
  again: { src: url("de-novo"), volume: 0.24 },
  removed: { src: url("removido"), volume: 0.3 },
  /** Took every ship home, and the others keep playing. */
  finished: { src: url("chegada"), volume: 0.35 },
  win: { src: url("vitoria"), volume: 0.62 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/* Seconds after the ship lands. */
/** "Lança de novo!" waits for the loud part of the sound before it. */
const AGAIN_AFTER = 0.7;
const FINISHED_AFTER = 0.6;

/** Each square of the walk; leaving the planet is one hop with the rocket. */
export const walkSound = (move: MoveOption): SoundClip => (move.from === PLANET ? SOUNDS.launch : SOUNDS.step);

function landingSound(move: MoveOption, view: Pick<HostView, "seats">, playerId: string): SoundClip | null {
  if (move.captured.length > 0) return SOUNDS.capture;
  if (move.to === PORTAL) return SOUNDS.portal;
  // Already heard on the way (`walkSound`).
  if (move.from === PLANET) return null;
  if (move.to > LAST_ORBIT) return move.from > LAST_ORBIT ? null : SOUNDS.tunnel;
  const position = view.seats.find((s) => s.playerId === playerId)?.position;
  return position !== undefined && isSafe(position, move.to) ? SOUNDS.safe : null;
}

/** What an outcome sounds like once the ship lands. */
export function outcomeSounds(outcome: Outcome, view: Pick<HostView, "seats" | "options">): SoundClip[] {
  const { move } = outcome;
  if (outcome.kind === "third_six") return [SOUNDS.thirdSix];
  if (!move) return [outcome.extra ? SOUNDS.again : SOUNDS.stuck];
  if (outcome.finished) {
    // Otherwise the match is over, and the victory of the final screen comes right after.
    const racing = view.seats.filter((s) => !s.removed && s.place === null).length;
    const goesOn = view.options.fullRanking && racing > 1;
    return goesOn ? [SOUNDS.portal, { ...SOUNDS.finished, delay: FINISHED_AFTER }] : [SOUNDS.portal];
  }
  const landing = landingSound(move, view, outcome.playerId);
  const clips: SoundClip[] = landing ? [landing] : [];
  if (outcome.extra) {
    const alone = !landing && move.from !== PLANET;
    clips.push(alone ? SOUNDS.again : { ...SOUNDS.again, delay: AGAIN_AFTER });
  }
  return clips;
}
