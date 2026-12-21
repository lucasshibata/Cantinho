import { seededRandom } from "@party-games/game-sdk/testing";
import { beginTurn, createInitialState, type Ctx } from "./rules";
import type { Meld, State } from "./types";

export function makeCtx(overrides: Partial<Ctx> = {}): Ctx {
  return {
    now: 0,
    random: seededRandom(3),
    configurerId: "a",
    connected: () => true,
    isHuman: () => true,
    ...overrides,
  };
}

/** A meld with the given id and tiles. */
export function meld(id: string, ...tiles: string[]): Meld {
  return { id, tiles };
}

export interface PlayingSetup {
  seats?: string[];
  racks?: Record<string, string[]>;
  table?: Meld[];
  pool?: string[];
  opened?: Record<string, boolean>;
  turnSeconds?: 30 | 60 | 90 | 120 | null;
  rounds?: number;
  now?: number;
}

/** A round in progress with hand-picked racks, table and pool; the first seat on turn. */
export function playing(setup: PlayingSetup = {}): State {
  const seats = setup.seats ?? ["a", "b"];
  const state = createInitialState(seats.map((id) => ({ id })));
  state.options.turnSeconds = setup.turnSeconds === undefined ? 90 : setup.turnSeconds;
  state.options.rounds = setup.rounds ?? 1;
  state.totalRounds = state.options.rounds;
  state.round = 1;
  state.phase = "playing";
  state.racks = Object.fromEntries(seats.map((id) => [id, setup.racks?.[id] ?? []]));
  state.table = setup.table ?? [];
  state.pool = setup.pool ?? [];
  state.nextMeldId = 100;
  for (const id of seats) state.opened[id] = setup.opened?.[id] ?? false;
  beginTurn(state, seats[0] as string, makeCtx({ now: setup.now ?? 0 }));
  return state;
}

/** Every tile in the pool, racks and committed table (the draft is a copy of those). */
export function tilesOf(state: State): string[] {
  return [...state.pool, ...Object.values(state.racks).flat(), ...state.table.flatMap((m) => m.tiles)];
}
