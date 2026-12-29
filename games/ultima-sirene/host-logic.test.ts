import { describe, expect, it } from "vitest";
import {
  atPlace,
  doorName,
  enqueue,
  eventText,
  nextStep,
  noticeMs,
  placeSize,
  soundSlot,
  stackZombies,
  toPlace,
  zombieCount,
} from "./host-logic";
import type { HostView, LogEntry, Zombie } from "./types";

const zombie = (id: number, kind: Zombie["kind"], extra: Partial<Zombie> = {}): Zombie => ({
  id,
  kind,
  place: "police",
  health: 1,
  dormant: false,
  ...extra,
});
const nameOf = () => "Ana";

describe("stackZombies", () => {
  it("groups by kind and sleep, dangerous first and sleeping last", () => {
    const stacks = stackZombies(
      [
        zombie(1, "walker", { dormant: true }),
        zombie(2, "walker"),
        zombie(3, "walker"),
        zombie(4, "colossus", { health: 7 }),
        zombie(5, "walker", { place: "school" }),
      ],
      "police",
    );
    expect(stacks).toEqual([
      { kind: "colossus", dormant: false, count: 1, health: 7 },
      { kind: "walker", dormant: false, count: 2, health: 1 },
      { kind: "walker", dormant: true, count: 1, health: 1 },
    ]);
  });
});

describe("texts", () => {
  it("uses the article of the place", () => {
    expect(atPlace("market")).toBe("no Mercado");
    expect(toPlace("school")).toBe("para a Biblioteca");
    expect(doorName("west|market")).toBe("porta do Mercado");
  });
  it("lists zombies", () => {
    expect(zombieCount({ walker: 2, armored: 1 })).toBe("1 Blindado e 2 Errantes");
  });
  it("counts the hits from the dice", () => {
    const attack = (dice: number[]): LogEntry => ({
      seq: 1,
      type: "attacked",
      playerId: "p",
      weapon: "pipe",
      from: "school",
      place: "school",
      dice,
      hits: 4,
      kills: [],
      friendly: [],
    });
    expect(eventText(attack([1, 3]), nameOf)).toBe("Ana atacou com Cano de Ferro: errou");
    expect(eventText(attack([1, 4]), nameOf)).toBe("Ana atacou com Cano de Ferro: feriu");
  });
  it("writes a sentence for events", () => {
    const e: LogEntry = {
      seq: 1,
      type: "bitten",
      playerId: "p",
      by: "walker",
      place: "school",
      damage: 0,
      absorbed: 1,
    };
    expect(eventText(e, nameOf)).toBe("Errante atacou Ana: o Colete segurou");
  });
});

describe("queue", () => {
  const moved = (seq: number): LogEntry => ({
    seq,
    type: "moved",
    playerId: "p",
    from: "school",
    to: "river",
  });
  const woke = (seq: number): LogEntry => ({ seq, type: "woke", place: "gas" });
  it("keeps only what gets a popup and stays short", () => {
    expect(enqueue([], [moved(1), woke(2)])).toEqual([woke(2)]);
    const long = enqueue(
      [],
      Array.from({ length: 20 }, (_, i) => woke(i + 1)),
    );
    expect(long).toHaveLength(12);
    expect(long[0]?.seq).toBe(1);
  });
  it("is faster when long", () => {
    expect([noticeMs(0), noticeMs(3), noticeMs(9)]).toEqual([1200, 800, 500]);
  });
  it("spaces the sounds and drops the excess", () => {
    expect(soundSlot(1000, 0)).toBe(1000);
    expect(soundSlot(1000, 1150)).toBe(1150);
    expect(soundSlot(1000, 3000)).toBeNull();
  });
});

describe("nextStep", () => {
  const view = (installed: number, broadcast: HostView["progress"]["broadcast"], floor = true) => ({
    progress: { id: "radio" as const, installed, broadcast },
    round: 3,
    survivors: [],
    places: floor
      ? [
          {
            id: "police" as const,
            noise: 0,
            stock: 0,
            groups: 0,
            floor: [{ id: 1, kind: "antenna" as const, charges: null }],
          },
        ]
      : [],
  });
  it("follows the mission", () => {
    expect(nextStep(view(0, null))).toBe("Peguem a peça: Delegacia.");
    expect(nextStep(view(2, null, false))).toContain("Levem as peças");
    expect(nextStep(view(3, { from: 4, held: 0 }))).toContain("próxima rodada");
    expect(nextStep(view(3, { from: 3, held: 0 }))).toContain("de pé");
  });
});

describe("agreement", () => {
  const arrived = (zombies: Partial<Record<Zombie["kind"], number>>): LogEntry => ({
    seq: 1,
    type: "arrived",
    place: "river",
    die: 1,
    zombies,
  });
  it("follows the total of zombies", () => {
    expect(eventText(arrived({ walker: 1 }), nameOf)).toBe("Chegou 1 Errante na Rua do Rio");
    expect(eventText(arrived({ walker: 2 }), nameOf)).toBe("Chegaram 2 Errantes na Rua do Rio");
    expect(eventText(arrived({ walker: 1, screamer: 1 }), nameOf)).toBe(
      "Chegaram 1 Gritador e 1 Errante na Rua do Rio",
    );
    const moved: LogEntry = {
      seq: 2,
      type: "zombies_moved",
      kind: "walker",
      count: 1,
      from: "river",
      to: "school",
    };
    expect(eventText(moved, nameOf)).toBe("1 Errante foi para a Biblioteca");
  });
});

describe("placeSize", () => {
  it("shrinks as the place gets crowded", () => {
    const room = [0.17, 0.17, 0.55, 0.83] as const;
    expect(placeSize(6, room)).toBe("big");
    expect(placeSize(10, room)).toBe("medium");
    expect(placeSize(14, room)).toBe("small");
    expect(placeSize(2, [0, 0.17, 0.17, 1.83])).toBe("big");
  });
});
