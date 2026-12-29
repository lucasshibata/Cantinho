import { describe, expect, it } from "vitest";
import {
  chanceText,
  myAttack,
  newAttack,
  panelFor,
  reconcile,
  resultLines,
  statusLine,
  vibrationFor,
  waysBySide,
  zombieGroups,
  type AttackSheet,
} from "./controller-logic";
import { MISSIONS, doorIds, type Door, type PlaceId, type Side } from "./map";
import type {
  Actions,
  AttackTarget,
  LogEntry,
  Option,
  PlayerView,
  SurvivorInfo,
  Zombie,
} from "./types";

const layout = MISSIONS.radio.layout;

const zombie = (id: number, place: PlaceId, health = 1): Zombie => ({
  id,
  kind: health > 1 ? "armored" : "walker",
  place,
  health,
  dormant: false,
});

const survivor = (playerId: string, extra: Partial<SurvivorInfo> = {}): SurvivorInfo => ({
  playerId,
  character: "iris",
  place: "school",
  health: 6,
  maxHealth: 6,
  energy: 4,
  status: "standing",
  roundsToLive: null,
  items: [{ id: 1, kind: "pistol", charges: 6 }],
  ready: false,
  stats: { kills: 0, damageTaken: 0, revives: 0, noise: 0 },
  ...extra,
});

const option = (extra: Partial<Option> = {}): Option => ({
  action: "move",
  energy: 1,
  noise: 0,
  blocked: null,
  ...extra,
});

function actions(targets: AttackTarget[], extra: Partial<Actions> = {}): Actions {
  return {
    moves: [{ ...option(), to: "workshops", side: "right" }],
    doors: [],
    search: option(),
    attacks: [
      { ...option({ action: "attack", noise: 2 }), item: 1, dice: 2, hits: 4, damage: 1, targets },
    ],
    uses: [],
    give: { ...option(), to: [] },
    pickups: [],
    revives: [],
    shout: option(),
    mission: [],
    ...extra,
  };
}

function view(extra: Partial<PlayerView> = {}): PlayerView {
  const doors: Door[] = doorIds(layout).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: "closed", hp: 3 };
  });
  return {
    phase: "survivors",
    mission: "radio",
    picks: [],
    survivors: [survivor("me"), survivor("ana")],
    round: 1,
    rounds: 12,
    places: layout.places.map((id) => ({ id, noise: 0, stock: 0, floor: [], groups: 0 })),
    entrances: ["harbor"],
    doors,
    zombies: [],
    progress: { id: "radio", installed: 0, broadcast: null },
    hordeStep: null,
    result: null,
    stepSeq: 1,
    remainingMs: 100_000,
    limitMs: 120_000,
    log: [],
    canConfigure: false,
    spectator: false,
    actions: actions([]),
    pending: null,
    offersToMe: [],
    myOffer: null,
    ...extra,
  };
}

describe("texts", () => {
  it("tells the chance of each die", () => {
    expect(chanceText(4)).toBe("4+ = 50%");
    expect(chanceText(3)).toBe("3+ = 67%");
  });

  it("counts hits from the dice and the value needed", () => {
    const entry: LogEntry = {
      seq: 2,
      type: "attacked",
      playerId: "me",
      weapon: "pistol",
      from: "school",
      place: "river",
      dice: [5, 1],
      hits: 4,
      kills: ["walker"],
      friendly: ["ana"],
    };
    expect(myAttack([entry], "me")).toBe(entry);
    expect(myAttack([entry], "ana")).toBeNull();
    expect(resultLines(entry, () => "Ana")).toEqual([
      "1 acerto.",
      "Eliminou 1 Errante.",
      "Fogo amigo: Ana (1 de dano).",
    ]);
  });

  it("explains why the player only watches", () => {
    const down = view({
      actions: null,
      survivors: [survivor("me", { status: "down", roundsToLive: 2 })],
    });
    expect(statusLine(down, "me")).toContain("Restam 2 rodadas");
    expect(statusLine(view({ spectator: true }), "x")).toContain("assistindo");
  });
});

describe("panel", () => {
  it("follows the phase and what the player may do", () => {
    expect(panelFor(view())).toBe("act");
    expect(panelFor(view({ actions: null }))).toBe("consult");
    expect(panelFor(view({ phase: "horde", actions: null }))).toBe("consult");
    expect(panelFor(view({ phase: "setup", actions: null }))).toBe("setup");
    expect(panelFor(view({ phase: "final", actions: null }))).toBe("final");
  });
});

describe("vibration", () => {
  it("only for what hurts this player", () => {
    const bite: LogEntry = {
      seq: 1,
      type: "bitten",
      playerId: "me",
      by: "walker",
      place: "school",
      damage: 1,
      absorbed: 0,
    };
    expect(vibrationFor([bite], "me")).not.toBeNull();
    expect(vibrationFor([bite], "ana")).toBeNull();
    expect(vibrationFor([{ ...bite, damage: 0, absorbed: 1 }], "me")).toBeNull();
    expect(vibrationFor([{ seq: 2, type: "fell", playerId: "me" }], "me")).toHaveLength(3);
  });
});

describe("open sheet", () => {
  const target = (place: PlaceId, ...zombies: Zombie[]): AttackTarget => ({
    place,
    zombies,
    atRisk: [],
  });

  it("groups zombies that are the same choice", () => {
    expect(zombieGroups([zombie(1, "river"), zombie(2, "river"), zombie(3, "river", 3)])).toHaveLength(
      2,
    );
  });

  it("fills in the steps with a single choice", () => {
    const v = view({ actions: actions([target("river", zombie(1, "river"), zombie(2, "river"))]) });
    const { sheet, notice } = reconcile(newAttack(), v, "me");
    expect(sheet).toMatchObject({ item: 1, place: "river", target: "walker:1:false" });
    expect(notice).toBeNull();
    expect(reconcile(sheet as AttackSheet, v, "me").sheet).toBe(sheet);
  });

  it("keeps the choice when another zombie changes, and warns when the place is gone", () => {
    const both = view({
      actions: actions([target("river", zombie(1, "river")), target("school", zombie(2, "school"))]),
    });
    const chosen: AttackSheet = { ...newAttack(1), place: "river", target: "walker:1:false" };
    expect(reconcile(chosen, both, "me").sheet).toBe(chosen);
    const gone = view({ actions: actions([target("school", zombie(2, "school"))]) });
    const next = reconcile(chosen, gone, "me");
    expect(next.notice).not.toBeNull();
    expect(next.sheet).toMatchObject({ place: "school" });
  });

  it("closes when the action becomes impossible", () => {
    const blocked = actions([]);
    const first = blocked.attacks[0];
    if (first) first.blocked = "Sem energia.";
    expect(reconcile(newAttack(1), view({ actions: blocked }), "me")).toEqual({
      sheet: null,
      notice: "Sem energia.",
    });
    expect(reconcile(newAttack(1), view({ actions: null }), "me").sheet).toBeNull();
    expect(reconcile({ kind: "item", item: 99 }, view(), "me").sheet).toBeNull();
    expect(
      reconcile({ kind: "item", item: 1 }, view({ actions: null }), "me").sheet,
    ).not.toBeNull();
  });
});

describe("arrows", () => {
  it("opens the closed door in the way, and keeps apart the ways of the same side", () => {
    const move = (to: PlaceId, side: Side, blocked: string | null = null) => ({ ...option({ blocked }), to, side });
    const ways = waysBySide({
      moves: [move("clock", "top"), move("school", "top", "Porta fechada"), move("post", "right"), move("ward", "left", "Falta energia")],
      doors: [{ ...option({ action: "open" }), door: "school|center", to: "school", what: "open" }],
    });
    expect(ways.top).toEqual([
      { to: "clock", input: { type: "move", to: "clock" }, blocked: null },
      { to: "school", input: { type: "open", door: "school|center" }, blocked: null },
    ]);
    expect(ways.left[0]?.blocked).toBe("Falta energia");
    expect(ways.bottom).toEqual([]);
  });
});
