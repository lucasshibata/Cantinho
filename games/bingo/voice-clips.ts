import type { SoundClip } from "@party-games/ui";
import { getLetra } from "./numbers";
import { TRADITIONAL_PHRASES } from "./phrases";
import {
  LETTER_TIMES,
  MISSING_TIMES,
  NOT_YET_TIME,
  NUMBER_TIMES,
  PHRASE_TIMES,
  SHOUT_TIME,
  type ClipTime,
} from "./voice-times";

/*
 * Locutor gravado (`apps/web/public/bingo/voz/`): letra, número e frase são arquivos separados,
 * tocados em sequência, e o aviso "Ainda não!" também ("Ainda não, amigo!" + "Faltam 3 números!"). Feito na ElevenLabs (voz "Brian - Natural, Engaging & Expressive",
 * Eleven v4). Puro, testável; quem toca é `voice.ts`.
 */

const url = (name: string) => `/bingo/voz/${name}.mp3`;
const twoDigits = (n: number) => String(n).padStart(2, "0");

const letterUrl = (n: number) => url(`letra-${getLetra(n).toLowerCase()}`);
const numberUrl = (n: number) => url(`numero-${twoDigits(n)}`);
const phraseUrl = (n: number) => url(`frase-${twoDigits(n)}`);
const SHOUT_URL = url("grito-bingo");
const NOT_YET_URL = url("ainda-nao");
const missingUrl = (missing: number) => url(`faltam-${twoDigits(missing)}`);

/** Um canal por pedaço: no mesmo canal, o número cortaria a letra. */
const CHANNELS = ["bingo:voz:letra", "bingo:voz:numero", "bingo:voz:frase"] as const;
export const VOICE_CHANNELS: readonly string[] = CHANNELS;

const VOLUME = 0.9;
/** O grito sai mais alto que o resto, por cima da fanfarra. */
const SHOUT_BOOST = 1.3;
/** Espera a bolinha estourar antes de falar. */
const START_DELAY = 0.3;
/** Pausas entre os pedaços, em segundos. */
const NUMBER_GAP = 0.15;
const PHRASE_GAP = 0.3;

/** Todos os arquivos, para pré-carregar (o som que chega atrasado não toca). */
export const VOICE_URLS: readonly string[] = [
  ...[1, 16, 31, 46, 61].map(letterUrl),
  ...Object.keys(NUMBER_TIMES).map((n) => numberUrl(Number(n))),
  ...Object.keys(PHRASE_TIMES).map((n) => phraseUrl(Number(n))),
  SHOUT_URL,
  NOT_YET_URL,
  ...Object.keys(MISSING_TIMES).map((n) => missingUrl(Number(n))),
];

export interface AnnouncementPlan {
  clips: SoundClip[];
  /** Segundos até a fala acabar. */
  duration: number;
}

/** "Letra I! Vinte e dois! Dois patinhos na lagoa!", com o horário de cada pedaço. */
export function announcementPlan(
  n: number,
  options: { traditional: boolean; volume: number },
): AnnouncementPlan {
  const parts: Part[] = [
    { src: letterUrl(n), time: LETTER_TIMES[getLetra(n)], gap: START_DELAY },
    { src: numberUrl(n), time: NUMBER_TIMES[n], gap: NUMBER_GAP },
  ];
  if (options.traditional && TRADITIONAL_PHRASES[n]) {
    parts.push({ src: phraseUrl(n), time: PHRASE_TIMES[n], gap: PHRASE_GAP });
  }
  return planOf(parts, options.volume);
}

/** O grito de "BINGO!" quando alguém ganha. */
export function shoutPlan(volume: number): AnnouncementPlan {
  return planOf([{ src: SHOUT_URL, time: SHOUT_TIME, gap: START_DELAY }], volume * SHOUT_BOOST);
}

/** "Ainda não, amigo! Faltam três números!"; null se não há gravação para a quantidade. */
export function notYetPlan(missing: number, volume: number): AnnouncementPlan | null {
  const time = MISSING_TIMES[missing];
  if (!time) return null;
  return planOf(
    [
      { src: NOT_YET_URL, time: NOT_YET_TIME, gap: START_DELAY },
      { src: missingUrl(missing), time, gap: PHRASE_GAP },
    ],
    volume,
  );
}

interface Part {
  src: string;
  time: ClipTime | undefined;
  /** Pausa antes do pedaço, em segundos. */
  gap: number;
}

function planOf(parts: readonly Part[], volume: number): AnnouncementPlan {
  const clips: SoundClip[] = [];
  let at = 0;
  parts.forEach(({ src, time, gap }, i) => {
    if (!time) return;
    const [start, end, gain] = time;
    at += gap;
    clips.push({ src, volume: VOLUME * gain * volume, offset: start, delay: at, channel: CHANNELS[i] });
    at += end - start;
  });
  return { clips, duration: at };
}
