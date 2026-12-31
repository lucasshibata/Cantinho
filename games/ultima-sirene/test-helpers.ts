/** A table for the tests: drives the rules with a fake clock and chosen dice. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { CHARACTER_IDS, type ItemKind, type PerkId, type ZombieCardId, type ZombieKind } from "./constants";
import { doorBetween, type DoorState, type MapId, type MissionId, type PlaceId } from "./map";
import { createInitialState } from "./match";
import { applyInput, deadline, onTimeout, removePlayer, setConnected, type Outcome } from "./rules";
import type { GameEvent, Input, Item, State, Survivor, Zombie } from "./types";
import { buildHostView, buildPlayerView } from "./views";
import { newItem, newZombie, type Ctx } from "./world";

/**
 * Streets of mission "radio" used by the tests. CENTER is at the library door, between BANDSTAND (left)
 * and POST (right); WEST (with a car) and HARBOR are two steps from CENTER, to each side.
 */
export const CENTER: PlaceId = "s3-2";
export const BANDSTAND: PlaceId = "s2-2";
export const POST: PlaceId = "s4-2";
export const WEST: PlaceId = "s1-2";
export const HARBOR: PlaceId = "s5-2";
/** North of BANDSTAND. */
export const CLOCK: PlaceId = "s2-1";
/** Three steps from CLOCK. */
export const STATION: PlaceId = "s4-2";
/** At the door of the police station. */
export const MILL: PlaceId = "s4-1";
/** At the door of the ward. */
export const FLOWERS: PlaceId = "s4-3";

export const IDS = ["a", "b", "c", "d", "e", "f"] as const;

/** Inputs that need no turn. */
const ANYTIME = new Set<Input["type"]>(["answer", "perk", "watch", "peek", "takeover"]);

export class Table {
  readonly state: State;
  time = 1_000;
  readonly offline = new Set<string>();
  private readonly forced: number[] = [];
  private readonly random: () => number;

  constructor(players = 2, seed = 7, mission: MissionId = "radio", map: MapId = "grid") {
    this.state = createInitialState(IDS.slice(0, players), mission, map);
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

  /** a is Íris, b is Tonho, c is Dara... Stops at the dice for the order. */
  toOrder(): this {
    this.state.picks.forEach((p, i) => (p.character = CHARACTER_IDS[i] ?? null));
    return this.do("a", { type: "setup_step", step: "characters" }).do("a", { type: "start" });
  }

  /** The first round, with the turns in the order a, b, c... No events, but the ones a test puts on the pile. */
  start(): this {
    this.toOrder();
    while (this.state.phase === "order") this.timeout();
    this.state.turnOrder = this.state.survivors.map((s) => s.playerId);
    this.state.turn = "a";
    this.state.eventDeck = [];
    return this;
  }

  /** Everybody in the library, with a weapon and one more item. */
  kitted(): this {
    this.state.survivors.forEach((s, i) => {
      s.place = "school";
      this.item(s.playerId, "pipe");
      this.item(
        s.playerId,
        (["bandage", "planks", "energy", "bat", "flashlight", "alarm"] as const)[i] ?? "bat",
      );
    });
    return this;
  }

  /** Everybody picks the same bonus, so that the match goes on. */
  determined(perk: PerkId = "energy"): this {
    for (const id of [...(this.state.determination?.waiting ?? [])]) this.act(id, { type: "perk", perk });
    return this;
  }

  /** Gives the turn to a player, whoever has it. */
  turn(id: string): this {
    if (this.state.phase === "survivors" && this.survivor(id).status === "standing") {
      this.state.turn = id;
      this.survivor(id).done = false;
    }
    return this;
  }

  /** No zombies, nobody arriving and every house already seen: only what the test puts on the map. */
  quiet(): this {
    this.state.zombies = [];
    this.state.groups = [];
    this.state.unexplored = [];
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

  /** Puts these on the top of the pile of items, the first one first. */
  pile(...kinds: ItemKind[]): Item[] {
    const items = kinds.map((kind) => newItem(this.state, kind));
    this.state.itemDeck.unshift(...items);
    return items;
  }

  /** The next zombie cards to be drawn. */
  cards(...ids: ZombieCardId[]): this {
    this.state.zombieDeck.unshift(...ids);
    return this;
  }

  /** The next dice to be rolled. */
  dice(...values: number[]): this {
    this.forced.push(...values.map((v) => (v - 1) / 6 + 0.01));
    return this;
  }

  act(id: string, input: Input): Outcome {
    return applyInput(this.state, id, input, this.ctx());
  }

  /** Whoever acts gets the turn first (but for `ANYTIME`). */
  do(id: string, input: Input): this {
    if (!ANYTIME.has(input.type)) this.turn(id);
    expect(this.act(id, input)).toEqual({ ok: true });
    return this;
  }

  /** The input has to be refused without changing anything. */
  refuse(id: string, input: Input): string {
    if (!ANYTIME.has(input.type)) this.turn(id);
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

  /** Everybody standing ends their turn: the horde starts. */
  ready(): this {
    const { round } = this.state;
    // Without events in the horde, the next round starts at once.
    while (this.state.phase === "survivors" && this.state.round === round && this.state.turn)
      this.do(this.state.turn, { type: "end_turn" });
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
    return this.state.log.filter(
      (e): e is Extract<GameEvent, { type: T }> & { seq: number } => e.type === type,
    );
  }
}
