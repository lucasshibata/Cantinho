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
    ...overrides,
  };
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
