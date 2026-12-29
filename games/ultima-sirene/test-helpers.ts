/** A table for the tests: drives the rules with a fake clock and chosen dice. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { CHARACTER_IDS, type ItemKind, type ZombieKind } from "./constants";
import { doorBetween, type DoorState, type PlaceId } from "./map";
import { createInitialState, newZombie } from "./match";
import { applyInput, deadline, onTimeout, removePlayer, setConnected, type Outcome } from "./rules";
import type { GameEvent, Input, Item, State, Survivor, Zombie } from "./types";
import { buildHostView, buildPlayerView } from "./views";
import { newItem, type Ctx } from "./world";

export const IDS = ["a", "b", "c", "d", "e", "f"] as const;

export class Table {
  readonly state: State;
  time = 1_000;
  readonly offline = new Set<string>();
  private readonly forced: number[] = [];
  private readonly random: () => number;

  constructor(players = 2, seed = 7) {
    this.state = createInitialState(IDS.slice(0, players));
    this.random = seededRandom(seed);
  }

  ctx(): Ctx {
    return {
      now: this.time,
      random: () => this.forced.shift() ?? this.random(),
      configurerId: "a",
      isConnected: (id) => !this.offline.has(id),
      isBot: () => false,
    };
  }

  /** a is Íris, b is Tonho, c is Dara... */
  start(): this {
    this.state.picks.forEach((p, i) => (p.character = CHARACTER_IDS[i] ?? null));
    return this.do("a", { type: "start" });
  }

  /** No zombies and nobody arriving: only what the test puts on the map. */
  quiet(): this {
    this.state.zombies = [];
    this.state.groups = [];
    return this;
  }

  survivor(id: string): Survivor {
    const survivor = this.state.survivors.find((s) => s.playerId === id);
    if (!survivor) throw new Error(`no survivor ${id}`);
    return survivor;
  }

  put(id: string, place: PlaceId): this {
    this.survivor(id).place = place;
    return this;
  }

  zombie(kind: ZombieKind, place: PlaceId, changes: Partial<Zombie> = {}): Zombie {
    const zombie = Object.assign(newZombie(this.state, kind, place), changes);
    this.state.zombies.push(zombie);
    return zombie;
  }

  door(a: PlaceId, b: PlaceId, state?: DoorState) {
    const door = doorBetween(this.state.doors, a, b);
    if (!door) throw new Error(`no door ${a} ${b}`);
    if (state) door.state = state;
    return door;
  }

  item(id: string, kind: ItemKind): Item {
    const item = newItem(this.state, kind);
    this.survivor(id).items.push(item);
    return item;
  }

  held(id: string, kind: ItemKind): Item {
    const item = this.survivor(id).items.find((i) => i.kind === kind);
    if (!item) throw new Error(`${id} has no ${kind}`);
    return item;
  }

  /** The next dice to be rolled. */
  dice(...values: number[]): this {
    this.forced.push(...values.map((v) => (v - 1) / 6 + 0.01));
    return this;
  }

  act(id: string, input: Input): Outcome {
    return applyInput(this.state, id, input, this.ctx());
  }

  do(id: string, input: Input): this {
    expect(this.act(id, input)).toEqual({ ok: true });
    return this;
  }

  /** The input has to be refused without changing anything. */
  refuse(id: string, input: Input): string {
    const before = JSON.stringify(this.state);
    const result = this.act(id, input);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(this.state)).toBe(before);
    return result.ok ? "" : result.error;
  }

  /** Fires the next clock, at its time. */
  timeout(): this {
    const at = deadline(this.state, this.time);
    if (at === null) throw new Error("no clock");
    this.time = Math.max(this.time, at);
    onTimeout(this.state, this.ctx());
    return this;
  }

  /** Lets time pass, firing the clocks on the way. */
  wait(ms: number): this {
    const end = this.time + ms;
    for (;;) {
      const at = deadline(this.state, this.time);
      if (at === null || at > end || this.state.phase === "final") break;
      this.timeout();
    }
    this.time = end;
    return this;
  }

  /** Everybody standing says they are done: the horde starts. */
  ready(): this {
    for (const s of this.state.survivors) {
      if (this.state.phase === "survivors" && s.status === "standing" && !s.ready)
        this.do(s.playerId, { type: "ready", ready: true });
    }
    return this;
  }

  /** Runs the horde to the end. */
  horde(): this {
    while (this.state.phase === "horde") this.timeout();
    return this;
  }

  endRound(): this {
    return this.ready().horde();
  }

  drop(id: string): this {
    this.offline.add(id);
    setConnected(this.state, id, false, this.time);
    return this;
  }

  reconnect(id: string): this {
    this.offline.delete(id);
    setConnected(this.state, id, true, this.time);
    return this;
  }

  leave(id: string): this {
    removePlayer(this.state, id, this.ctx());
    return this;
  }

  host() {
    return buildHostView(this.state, this.time);
  }

  view(id: string) {
    return buildPlayerView(this.state, id, this.ctx());
  }

  events<T extends GameEvent["type"]>(type: T) {
    return this.state.log.filter((e): e is Extract<GameEvent, { type: T }> & { seq: number } => e.type === type);
  }
}
