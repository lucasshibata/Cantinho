import type { SoundClip } from "@party-games/ui";
import type { GameEvent, RaiseName, Variant } from "./types";

const DIR = "/truco/sons";

/** `volume` and `offset` were measured in the files (about 0.07 RMS; the voices about 0.1). */
export const SOUNDS = {
  shuffle: { src: `${DIR}/embaralha.mp3`, volume: 0.9, offset: 0.3 },
  card: { src: `${DIR}/carta.mp3`, volume: 1, offset: 0.25 },
  manilha: { src: `${DIR}/manilha.mp3`, volume: 0.5, offset: 0.1 },
  slam: { src: `${DIR}/batida.mp3`, volume: 0.6, offset: 0.17 },
  trick: { src: `${DIR}/vaza.mp3`, volume: 0.3 },
  tie: { src: `${DIR}/empate.mp3`, volume: 1.2 },
  flee: { src: `${DIR}/corre.mp3`, volume: 0.55 },
  hand: { src: `${DIR}/mao.mp3`, volume: 0.85 },
  win: { src: `${DIR}/vitoria.mp3`, volume: 0.45 },
  voiceAccept: { src: `${DIR}/voz-desce.mp3`, volume: 0.45, offset: 0.16, channel: "voice" },
  voiceRan: { src: `${DIR}/voz-correu.mp3`, volume: 0.35, offset: 0.22, channel: "voice" },
  voiceWin: { src: `${DIR}/voz-vitoria.mp3`, volume: 0.38, channel: "voice" },
} as const satisfies Record<string, SoundClip>;

export const RAISE_VOICE: Record<RaiseName, SoundClip> = {
  truco: { src: `${DIR}/voz-truco.mp3`, volume: 0.45, offset: 0.1, channel: "voice" },
  seis: { src: `${DIR}/voz-seis.mp3`, volume: 0.4, offset: 0.05, channel: "voice" },
  nove: { src: `${DIR}/voz-nove.mp3`, volume: 0.45, offset: 0.03, channel: "voice" },
  doze: { src: `${DIR}/voz-doze.mp3`, volume: 0.45, offset: 0.16, channel: "voice" },
};

/** The 11/10 hand, when only one team is one step from winning. */
export const SPECIAL_VOICE: Record<Variant, SoundClip> = {
  paulista: { src: `${DIR}/voz-mao-11.mp3`, volume: 0.5, offset: 0.22, channel: "voice" },
  mineiro: { src: `${DIR}/voz-mao-10.mp3`, volume: 0.5, offset: 0.19, channel: "voice" },
};

export const SOUND_URLS: readonly string[] = [
  ...Object.values(SOUNDS),
  ...Object.values(RAISE_VOICE),
  ...Object.values(SPECIAL_VOICE),
].map((clip) => clip.src);

/** When the played card lands (`tr-fly` in host-stage.tsx takes 0.45 s). */
const LAND = 0.4;
/** When the result banner shows up (`animationDelay` in host-banners.tsx). */
const RESULT = 1.1;
/** The voice comes right after the noise that calls the attention. */
const VOICE_AFTER = 0.25;

const at = (clip: SoundClip, delay: number): SoundClip => ({ ...clip, delay });

/** What the TV plays for an event (seconds in `delay`). */
export function soundsFor(event: GameEvent, variant: Variant): SoundClip[] {
  switch (event.type) {
    case "hand_start":
      return event.kind === "eleven" ? [SOUNDS.shuffle, at(SPECIAL_VOICE[variant], 1)] : [SOUNDS.shuffle];
    case "played":
      return [at(event.manilha ? SOUNDS.manilha : SOUNDS.card, LAND)];
    case "trick_end":
      return [at(event.winnerTeam === null ? SOUNDS.tie : SOUNDS.trick, LAND + 0.5)];
    case "raised":
      return [SOUNDS.slam, at(RAISE_VOICE[event.raise], VOICE_AFTER)];
    case "accepted":
    case "eleven_play":
      return [SOUNDS.slam, at(SOUNDS.voiceAccept, VOICE_AFTER)];
    case "ran":
    case "eleven_run":
      return [SOUNDS.flee, at(SOUNDS.voiceRan, 0.5)];
    case "hand_end":
      return [at(event.result.winnerTeam === null ? SOUNDS.tie : SOUNDS.hand, RESULT)];
    case "game_over":
      return [SOUNDS.win, at(SOUNDS.voiceWin, 0.6)];
    case "match_start":
    case "timeout":
    case "taunt":
    case "rejected":
      return [];
  }
}
