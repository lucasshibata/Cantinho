import { createBotRunner } from "./bots";
import type { Cancel, Game, GamePlayer, GameScores, Room } from "./game";

/** Builds a fake player for tests. */
export function makePlayer(id: string, overrides: Partial<GamePlayer> = {}): GamePlayer {
  return {
    id,
    name: id,
    avatar: "🐶",
    color: "#3b82f6",
    connected: true,
    score: 0,
    isVip: false,
    isBot: false,
    ...overrides,
  };
}

/** Builds a fake bot player for tests. */
export function makeBot(id: string, overrides: Partial<GamePlayer> = {}): GamePlayer {
  return makePlayer(id, { isBot: true, ...overrides });
}

/** Deterministic PRNG (mulberry32) so tests are reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ScheduledTask {
  id: number;
  at: number;
  callback: () => void;
}

export interface TestRoom<S> extends Room<S> {
  /** Moves the fake clock forward, running due scheduled callbacks in order. */
  advance(ms: number): void;
  /** Last `announceEnd` value (ms from when it was called), or null if never called (or called off). */
  readonly announcedEndMs: number | null;
  /** Scores passed to endGame, or null while the game is running. */
  readonly endedWith: GameScores | null;
  /** Every event passed to emit, in order. */
  readonly events: readonly unknown[];
  /** Number of sync() calls. */
  readonly syncCount: number;
  /** Replaces the participants (e.g. to simulate a disconnection). */
  setPlayers(players: GamePlayer[]): void;
}

/**
 * In-memory Room with a fake clock, for unit-testing game rules without Colyseus.
 *
 *   const room = createTestRoom(myGame, [makePlayer("a"), makePlayer("b")]);
 *   myGame.onStart(room);
 *   room.advance(3000);
 */
export function createTestRoom<S, I, HV, PV>(
  game: Game<S, I, HV, PV>,
  initialPlayers: GamePlayer[],
  options: { seed?: number; startTime?: number } = {},
): TestRoom<S> {
  const random = seededRandom(options.seed ?? 1);
  let players = [...initialPlayers];
  let time = options.startTime ?? 0;
  let nextTaskId = 1;
  let tasks: ScheduledTask[] = [];
  let endedWith: GameScores | null = null;
  const events: unknown[] = [];
  let syncCount = 0;
  let announcedEndMs: number | null = null;

  const room: TestRoom<S> = {
    state: game.createState(initialPlayers, random),
    get players() {
      return players;
    },
    getPlayer: (id) => players.find((p) => p.id === id),
    now: () => time,
    random,
    schedule(ms, callback): Cancel {
      const task = { id: nextTaskId++, at: time + Math.max(0, ms), callback };
      tasks.push(task);
      return () => {
        tasks = tasks.filter((t) => t.id !== task.id);
      };
    },
    sync() {
      syncCount++;
    },
    emit(event) {
      events.push(event);
    },
    endGame(scores) {
      if (endedWith) throw new Error("endGame called twice");
      endedWith = scores;
      tasks = [];
    },
    announceEnd(ms) {
      announcedEndMs = ms === null ? null : Math.max(0, ms);
    },
    get announcedEndMs() {
      return announcedEndMs;
    },
    advance(ms) {
      const target = time + ms;
      for (;;) {
        const due = tasks
          .filter((t) => t.at <= target)
          .sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        tasks = tasks.filter((t) => t.id !== due.id);
        time = due.at;
        due.callback();
      }
      time = target;
    },
    get endedWith() {
      return endedWith;
    },
    get events() {
      return events;
    },
    get syncCount() {
      return syncCount;
    },
    setPlayers(next) {
      players = [...next];
    },
  };
  return room;
}

export interface SimulationOptions {
  /** Game time to simulate before giving up, in ms. Default 10 minutes. */
  maxMs?: number;
  /** Called after every step (to also play as a human in tests). */
  onStep?: () => void;
}

/**
 * Plays a game with its bots on a test room: starts it, then advances the fake clock in
 * `botTickMs` steps (calling `tick` for real-time games and letting every bot act).
 * Stops when the game ended or `maxMs` of game time passed. Returns the elapsed game time.
 */
export function simulateWithBots<S, I, HV, PV>(
  game: Game<S, I, HV, PV>,
  room: TestRoom<S>,
  options: SimulationOptions = {},
): number {
  const decide = game.decideBot;
  if (!decide) throw new Error(`${game.id} has no decideBot`);
  const runner = createBotRunner<I>({
    botIds: () => room.players.filter((p) => p.isBot).map((p) => p.id),
    decide: (id) => {
      const bot = room.getPlayer(id);
      return bot ? decide.call(game, room, bot) : null;
    },
    submit(id, raw) {
      const bot = room.getPlayer(id);
      const parsed = game.parseInput(raw);
      if (bot && parsed !== null) game.onInput(room, bot, parsed);
    },
    now: () => room.now(),
  });
  const stepMs = game.botTickMs ?? 250;
  const maxMs = options.maxMs ?? 600_000;
  const start = room.now();
  game.onStart(room);
  while (room.endedWith === null && room.now() - start < maxMs) {
    runner.step();
    options.onStep?.();
    // Real-time games tick at their own rate inside each bot step.
    if (game.tick && game.tickRate) {
      const tickMs = 1000 / game.tickRate;
      for (let t = 0; t + 1e-6 < stepMs && room.endedWith === null; t += tickMs) {
        room.advance(tickMs);
        game.tick(room, tickMs);
      }
    } else {
      room.advance(stepMs);
    }
  }
  return room.now() - start;
}
