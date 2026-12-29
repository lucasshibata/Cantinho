import { DICE_THROW_MS } from "@party-games/dice";
import type { SoundClip } from "@party-games/ui";
import { HOTEL } from "./constants";
import type { GameEvent, LogEntry, Phase } from "./types";

/*
 * Sounds of the TV (`apps/web/public/magnatas/sons/`), generated on ElevenLabs. `volume` evens out
 * the files, which came with very different levels, `offset` skips the silence at the start and
 * `length` is the loud part, in seconds (all measured on the MP3s: changed a file, check them).
 */

export interface GameSound extends SoundClip {
  length: number;
}

const url = (name: string) => `/magnatas/sons/${name}.mp3`;

export const SOUNDS = {
  start: { src: url("comeco"), volume: 0.35, length: 0.7 },
  piece: { src: url("peca"), volume: 0.6, length: 0.25 },
  /** Repeats at every turn: a little quieter. */
  turn: { src: url("vez"), volume: 0.6, length: 0.3 },
  /** The delay puts the first hit where the 3D dice touch the table. */
  roll: { src: url("dado"), volume: 1.6, delay: 0.18, length: 1 },
  double: { src: url("dupla"), volume: 0.85, length: 0.3 },
  /** One space; quieter, because it repeats. */
  step: { src: url("passo"), volume: 0.7, offset: 0.16, length: 0.1 },
  lastRound: { src: url("ultima-rodada"), volume: 0.65, length: 1 },

  salary: { src: url("salario"), volume: 0.5, length: 0.65 },
  receive: { src: url("recebe"), volume: 0.75, offset: 0.15, length: 0.4 },
  /** Paid to other players. */
  rent: { src: url("aluguel"), volume: 0.85, offset: 0.08, length: 0.6 },
  /** Paid to the bank. */
  tax: { src: url("imposto"), volume: 0.75, offset: 0.1, length: 0.6 },
  pot: { src: url("premio"), volume: 0.55, length: 1.3 },
  debt: { src: url("divida"), volume: 0.8, length: 0.6 },

  buy: { src: url("compra"), volume: 0.65, length: 0.4 },
  house: { src: url("construcao"), volume: 0.8, length: 0.75 },
  hotel: { src: url("hotel"), volume: 0.75, length: 0.7 },
  sell: { src: url("demolicao"), volume: 0.45, length: 0.65 },
  mortgage: { src: url("hipoteca"), volume: 0.42, length: 0.4 },
  redeem: { src: url("resgate"), volume: 0.65, length: 0.4 },

  card: { src: url("carta"), volume: 0.85, offset: 0.2, length: 0.2 },
  arrested: { src: url("detencao"), volume: 0.35, length: 1.1 },
  freed: { src: url("livre"), volume: 0.48, length: 0.5 },

  auction: { src: url("leilao"), volume: 0.5, length: 0.3 },
  bid: { src: url("lance"), volume: 0.4, length: 0.15 },
  auctioned: { src: url("arrematado"), volume: 0.35, length: 0.5 },
  trade: { src: url("troca"), volume: 0.6, length: 0.5 },
  refused: { src: url("recusa"), volume: 0.33, length: 0.4 },

  bankrupt: { src: url("falencia"), volume: 0.7, length: 1.5 },
  win: { src: url("vitoria"), volume: 0.55, length: 1.6 },
} as const satisfies Record<string, GameSound>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((sound) => sound.src);

function eventSound(event: GameEvent): GameSound | null {
  switch (event.type) {
    // Heard when the dice are thrown (`rollSounds`).
    case "rolled":
      return null;
    case "salary":
      return SOUNDS.salary;
    case "bought":
      return event.auction ? SOUNDS.auctioned : SOUNDS.buy;
    case "paid":
      return event.toIds.length > 0 ? SOUNDS.rent : SOUNDS.tax;
    case "received":
      return SOUNDS.receive;
    case "pot":
      return SOUNDS.pot;
    case "card":
      return SOUNDS.card;
    case "arrested":
      return SOUNDS.arrested;
    case "freed":
      return SOUNDS.freed;
    case "built":
      return event.level === HOTEL ? SOUNDS.hotel : SOUNDS.house;
    case "sold":
      return SOUNDS.sell;
    case "mortgaged":
      return SOUNDS.mortgage;
    case "redeemed":
      return SOUNDS.redeem;
    case "traded":
      return SOUNDS.trade;
    case "unsold":
    case "no_double":
    case "trade_refused":
    case "trade_void":
      return SOUNDS.refused;
    case "bankrupt":
    case "quit":
      return SOUNDS.bankrupt;
    case "last_round":
      return SOUNDS.lastRound;
  }
}

/** What the sounds follow. */
export interface SoundSnapshot {
  logSeq: number;
  turnId: string | null;
  phase: Phase;
  /** Current bid. */
  price: number;
  /** Players who already have a piece. */
  pieces: number;
}

/**
 * Sounds of a change on the screen, in order, to be played one after the other. `log` is the
 * history of the new state. A sound never repeats in the same change: a liquidation sells and
 * mortgages many things at once.
 */
export function soundsFor(before: SoundSnapshot, now: SoundSnapshot, log: readonly LogEntry[]): GameSound[] {
  const sounds = new Set<GameSound>();
  for (const event of log) {
    const sound = event.seq > before.logSeq ? eventSound(event) : null;
    if (sound) sounds.add(sound);
  }
  const entered = (phase: Phase) => now.phase === phase && before.phase !== phase;
  if (entered("final")) return [...sounds, SOUNDS.win];
  if (entered("order")) sounds.add(SOUNDS.start);
  if (now.phase === "pick" && now.pieces > before.pieces) sounds.add(SOUNDS.piece);
  if (entered("auction")) sounds.add(SOUNDS.auction);
  // Back from a trade, the debt is the same one.
  if (entered("debt") && before.phase !== "trade") sounds.add(SOUNDS.debt);
  if (now.phase === "auction" && now.price > before.price) sounds.add(SOUNDS.bid);
  // The bell of the last round already calls the next player.
  if (now.turnId !== null && now.turnId !== before.turnId && !sounds.has(SOUNDS.lastRound)) sounds.add(SOUNDS.turn);
  return [...sounds];
}

/** The bell of a double only rings once the dice have landed. */
export function rollSounds(dice: readonly [number, number] | null): SoundClip[] {
  if (!dice || dice[0] !== dice[1]) return [SOUNDS.roll];
  return [SOUNDS.roll, { ...SOUNDS.double, delay: DICE_THROW_MS / 1000 }];
}

/** These answer a tap, and may come many times in a row: they never wait for the previous sound. */
export const isInstant = (sound: GameSound): boolean => sound === SOUNDS.bid || sound === SOUNDS.piece;
