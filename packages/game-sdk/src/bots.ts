import type { GamePlayer } from "./game";

/**
 * What a bot wants to do next. The runtime does not run the input at once: it waits
 * `delayMs` so the bot has a human-like reaction time.
 */
export interface BotPlan<I> {
  /** Input to send, exactly what a phone would send (it goes through `parseInput`). */
  input: I;
  /** Reaction time, in ms, counted from the first time the bot saw this `key`. */
  delayMs: number;
  /**
   * Identifies the situation the bot is reacting to (e.g. `round:3`, `center:12`).
   * While the key stays the same the original plan (and its due time) is kept, even though
   * `decideBot` is called again; when it changes the bot reconsiders from scratch.
   */
  key: string;
}

export interface BotRunnerOptions<I> {
  /** Ids of the bots that should be thinking right now. */
  botIds(): readonly string[];
  /** The game's `decideBot` for one bot: null means "nothing to do now". */
  decide(botId: string): BotPlan<I> | null;
  /** Sends the input of a bot to the game. */
  submit(botId: string, input: I): void;
  now(): number;
}

export interface BotRunner {
  /** Looks at every bot once; call it every `botTickMs`. */
  step(): void;
  /** Forgets pending plans (new match). */
  reset(): void;
}

interface Pending<I> {
  key: string;
  dueAt: number;
  input: I;
}

/** Turns `decideBot` plans into inputs at the right time. Shared by the server and the tests. */
export function createBotRunner<I>(options: BotRunnerOptions<I>): BotRunner {
  const pending = new Map<string, Pending<I>>();
  return {
    step() {
      const now = options.now();
      for (const botId of options.botIds()) {
        const plan = options.decide(botId);
        if (!plan) {
          pending.delete(botId);
          continue;
        }
        let current = pending.get(botId);
        if (!current || current.key !== plan.key) {
          current = { key: plan.key, dueAt: now + Math.max(0, plan.delayMs), input: plan.input };
          pending.set(botId, current);
        }
        if (now < current.dueAt) continue;
        pending.delete(botId);
        options.submit(botId, current.input);
      }
    },
    reset() {
      pending.clear();
    },
  };
}

const draws = new WeakMap<object, Map<string, number>>();

/**
 * A random number in [0, 1) that stays the same for the same `owner` (usually `room.state`) and
 * `key`. `decideBot` runs many times per second, so a bot's choice (and how long it takes)
 * has to be drawn once per situation, or it would flip on every call.
 */
export function rollOnce(owner: object, key: string, random: () => number): number {
  let map = draws.get(owner);
  if (!map) {
    map = new Map();
    draws.set(owner, map);
  }
  let value = map.get(key);
  if (value === undefined) {
    value = random();
    map.set(key, value);
  }
  return value;
}

/** Linear interpolation helper for reaction times: `between(1000, 3000, hash01(key))`. */
export function between(min: number, max: number, t: number): number {
  return min + (max - min) * t;
}

/** Bots among the participants. */
export function botsOf(players: readonly GamePlayer[]): GamePlayer[] {
  return players.filter((p) => p.isBot);
}
