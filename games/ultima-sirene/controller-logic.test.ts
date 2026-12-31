import { describe, expect, it } from "vitest";
import {
  chanceText,
  dangerGain,
  doorText,
  nearestFirst,
  newAttack,
  panelFor,
  queueNews,
  reconcile,
  resultLines,
  statusLine,
  vibrationFor,
  waysBySide,
  whereText,
  zombieCount,
  zombieGroups,
  type AttackEntry,
  type AttackSheet,
} from "./controller-logic";
import { MAPS, doorIds, type Door, type PlaceId, type Side } from "./map";
import type {
  Actions,
  AttackTarget,
  LogEntry,
  Option,
  PlayerView,
  SurvivorInfo,
  Zombie,
} from "./types";

const layout = MAPS.grid.layout;

const zombie = (id: number, place: PlaceId, health = 1): Zombie => ({
  id,
  kind: health > 1 ? "armored" : "walker",
  place,
  health,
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
  level: 0,
  danger: 1,
  nextDanger: 6,
  done: false,
  searched: [],
  perk: null,
  controlledBy: null,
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
    moves: [{ ...option(), to: "hall", side: "right" }],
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
    decoy: null,
    mission: [],
    research: null,
    depart: null,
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
    setup: { step: "characters", menu: null },
    mission: "radio",
    map: "grid",
    difficulty: "normal",
    picks: [],
    survivors: [survivor("me"), survivor("ana")],
    round: 1,
    order: { rolls: [], waiting: [] },
    turnOrder: ["me", "ana"],
    turn: "me",
    gate: "s0-3",
    hordeDanger: 1,
    places: layout.places.map((id) => ({ id, noise: 0, floor: [], groups: 0, trap: null })),
    entrances: ["s1-0"],
    doors,
    zombies: [],
    progress: { id: "radio", installed: 0, broadcast: null, samples: [], research: 0, escape: false },
    event: null,
    determination: null,
    crewNeeded: 1,
    actingAs: "a",
    perkFor: null,
    watch: null,
    takeovers: [],
    hordeStep: null,
    result: null,
    stepSeq: 1,
    remainingMs: 100_000,
    limitMs: 120_000,
    decks: { items: 10, zombies: 10 },
    unexplored: [],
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
    const entry: AttackEntry & { seq: number } = {
      seq: 2,
      type: "attacked",
      playerId: "me",
      weapon: "pistol",
      from: "school",
      place: "s2-1",
      dice: [5, 1],
      hits: 4,
      kills: ["walker"],
      friendly: ["ana"],
    };
    expect(resultLines(entry, () => "Ana")).toEqual([
      "1 acerto.",
      "Eliminou 1 Errante.",
      "+1 nível.",
      "Fogo amigo: Ana (1 de dano).",
    ]);
  });

  it("explains why the player only watches", () => {
    const down = view({
      actions: null,
      survivors: [survivor("me", { status: "down", roundsToLive: 2 })],
    });
    expect(statusLine(down, "me", () => "Ana")).toContain("Restam 2 rodadas");
    expect(statusLine(view({ spectator: true }), "x", () => "Ana")).toContain("assistindo");
    expect(statusLine(view({ actions: null, turn: "ana" }), "me", () => "Ana")).toContain(
      "Vez de Ana",
    );
  });
});

describe("panel", () => {
  it("follows the phase and what the player may do", () => {
    expect(panelFor(view())).toBe("act");
    expect(panelFor(view({ actions: null }))).toBe("watch");
    expect(panelFor(view({ phase: "horde", actions: null }))).toBe("watch");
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

describe("news", () => {
  const found: LogEntry = {
    seq: 1,
    type: "searched",
    playerId: "me",
    place: "school",
    items: ["knife"],
  };
  const house: LogEntry = {
    seq: 2,
    type: "zombie_card",
    reason: "house",
    playerId: "me",
    place: "school",
    card: "pair",
    danger: 1,
    zombies: { walker: 2 },
  };

  it("queues only my cards, in order", () => {
    const arrival: LogEntry = { ...house, seq: 3, reason: "arrival", playerId: null };
    const queue = queueNews([], [found, house, arrival], "me", false);
    expect(queue).toEqual([found, house]);
    expect(queueNews(queue, [], "me", false)).toBe(queue);
    expect(queueNews([], [found, house], "ana", false)).toEqual([]);
  });

  it("leaves the two cards of the flashlight to the choice", () => {
    expect(queueNews([], [{ ...found, items: ["knife", "axe"] }], "me", false)).toEqual([]);
  });

  it("drops everything after being away", () => {
    expect(queueNews([found], [house], "me", true)).toEqual([]);
  });

  it("names who was inside", () => {
    expect(zombieCount({ walker: 2, sniffer: 1 })).toBe("2 Errantes e 1 Farejador");
    expect(zombieCount({})).toBe("");
  });
});

describe("open sheet", () => {
  const target = (place: PlaceId, ...zombies: Zombie[]): AttackTarget => ({
    place,
    zombies,
    atRisk: [],
  });

  it("groups zombies that are the same choice", () => {
    expect(zombieGroups([zombie(1, "s2-1"), zombie(2, "s2-1"), zombie(3, "s2-1", 3)])).toHaveLength(
      2,
    );
  });

  it("fills in the steps with a single choice", () => {
    const v = view({ actions: actions([target("s2-1", zombie(1, "s2-1"), zombie(2, "s2-1"))]) });
    const { sheet, notice } = reconcile(newAttack(1), v, "me");
    expect(sheet).toMatchObject({ item: 1, place: "s2-1", target: "walker:1" });
    expect(notice).toBeNull();
    expect(reconcile(sheet as AttackSheet, v, "me").sheet).toBe(sheet);
  });

  it("stays open on the weapon, and on a step opened again, even with a single choice", () => {
    const v = view({ actions: actions([target("s2-1", zombie(1, "s2-1"))]) });
    const weapon = newAttack();
    expect(reconcile(weapon, v, "me")).toEqual({ sheet: weapon, notice: null });
    const place: AttackSheet = { ...newAttack(1), reopened: "place" };
    expect(reconcile(place, v, "me").sheet).toBe(place);
    const first: AttackSheet = { ...newAttack(1), place: "s2-1", reopened: "target" };
    expect(reconcile(first, v, "me").sheet).toBe(first);
  });

  it("keeps the choice when another zombie changes, and warns when the place is gone", () => {
    const both = view({
      actions: actions([target("s2-1", zombie(1, "s2-1")), target("school", zombie(2, "school"))]),
    });
    const chosen: AttackSheet = { ...newAttack(1), place: "s2-1", target: "walker:1" };
    expect(reconcile(chosen, both, "me").sheet).toBe(chosen);
    const gone = view({ actions: actions([target("school", zombie(2, "school"))]) });
    const next = reconcile(chosen, gone, "me");
    expect(next.notice).not.toBeNull();
    expect(next.sheet).toMatchObject({ place: "school" });
  });

  it("keeps the radio of Caíque open while it can be used", () => {
    const radio = (blocked: string | null) =>
      view({
        actions: actions([], {
          decoy: {
            ...option({ action: "decoy", energy: 0, noise: 3, blocked }),
            places: ["s2-1"],
          },
        }),
      });
    const open = { kind: "decoy" } as const;
    expect(reconcile(open, radio(null), "me").sheet).toBe(open);
    expect(reconcile(open, radio("Já usou nesta rodada."), "me")).toEqual({
      sheet: null,
      notice: "Já usou nesta rodada.",
    });
    expect(reconcile(open, view(), "me").sheet).toBeNull();
    expect(reconcile(open, view({ actions: null }), "me").sheet).toBeNull();
    const ability = { kind: "ability" } as const;
    expect(reconcile(ability, view({ actions: null }), "me").sheet).toBe(ability);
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

describe("where", () => {
  it("tells a place by what it is and which way", () => {
    expect(whereText(layout, "market", "market")).toBe("Aqui");
    expect(whereText(layout, "market", "storage")).toBe("Depósito · 1 para a direita");
    expect(whereText(layout, "s1-2", "s2-2")).toBe("Cruzamento · 1 para a direita");
    expect(whereText(layout, "s1-2", "s3-2")).toBe("Rua · 2 para a direita");
    expect(whereText(layout, "s1-2", "s2-1")).toBe("Rua · 1 para a direita, 1 para cima");
  });

  it("puts the nearest first", () => {
    const places: PlaceId[] = ["s3-2", "s1-2", "s2-2"];
    expect(nearestFirst(layout, "s1-2", places, (p) => p)).toEqual(["s1-2", "s2-2", "s3-2"]);
  });

  it("tells a door by its side", () => {
    expect(doorText("right")).toBe("porta à direita");
    expect(doorText("top")).toBe("porta de cima");
  });
});

describe("arrows", () => {
  it("has one way per side, and opens the closed door in the way", () => {
    const move = (to: PlaceId, side: Side, blocked: string | null = null) => ({
      ...option({ blocked }),
      to,
      side,
    });
    const ways = waysBySide({
      moves: [move("school", "top", "Porta fechada"), move("hall", "left", "Falta energia")],
      doors: [{ ...option({ action: "open" }), door: "school|s3-2", to: "school", what: "open" }],
    });
    expect(ways.top).toEqual({
      to: "school",
      input: { type: "open", door: "school|s3-2" },
      blocked: null,
      door: true,
    });
    expect(ways.left).toMatchObject({ blocked: "Falta energia", door: false });
    expect(ways.bottom).toBeNull();
  });
});

describe("dangers", () => {
  it("tells what each one gives", () => {
    expect([1, 2, 3, 4].map(dangerGain)).toEqual([
      "3 ações por turno",
      "+1 ação por turno (4 no total)",
      "Sem bônus novo",
      "Sem bônus novo",
    ]);
  });
});
