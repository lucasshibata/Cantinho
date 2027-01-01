import { describe, expect, it } from "vitest";
import {
  arrivalCards,
  atPlace,
  doorName,
  drawCaption,
  enqueue,
  eventText,
  beforeCards,
  beforeRooms,
  gateMark,
  isCardDraw,
  isNotice,
  itemFacts,
  noticeDuration,
  nextStep,
  noticeMs,
  pieceOverlap,
  pieceRoom,
  signRoom,
  soundSlot,
  stackZombies,
  toPlace,
  zombieCount,
} from "./host-logic";
import { DICE_THROW_MS } from "@party-games/dice";
import { CARD_SHOW_MS, DICE_SHOW_MS } from "./constants";
import { MAPS, borderSides, gatePlaces } from "./map";
import type { HostView, LogEntry, Zombie } from "./types";

const zombie = (id: number, kind: Zombie["kind"], extra: Partial<Zombie> = {}): Zombie => ({
  id,
  kind,
  place: "police",
  health: 1,
  ...extra,
});
const nameOf = () => "Ana";

describe("stackZombies", () => {
  it("groups by kind, dangerous first", () => {
    const stacks = stackZombies(
      [
        zombie(2, "walker"),
        zombie(3, "walker"),
        zombie(4, "colossus", { health: 7 }),
        zombie(5, "walker", { place: "school" }),
      ],
      "police",
    );
    expect(stacks).toEqual([
      { kind: "colossus", count: 1, health: 7 },
      { kind: "walker", count: 2, health: 1 },
    ]);
  });
});

describe("texts", () => {
  it("uses the article of the place", () => {
    expect(atPlace("market")).toBe("no Mercado");
    expect(toPlace("school")).toBe("para a Biblioteca");
    expect(doorName("s1-2|market")).toBe("porta do Mercado");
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
    expect(eventText(attack([1, 3]), nameOf, entrances)).toBe(
      "Ana atacou com Cano de Ferro: errou",
    );
    expect(eventText(attack([1, 4]), nameOf, entrances)).toBe(
      "Ana atacou com Cano de Ferro: feriu",
    );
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
    expect(eventText(e, nameOf, entrances)).toBe("Errante atacou Ana: o Colete segurou");
  });
});

describe("queue", () => {
  const moved = (seq: number): LogEntry => ({
    seq,
    type: "moved",
    playerId: "p",
    from: "school",
    to: "s8-3",
  });
  const fell = (seq: number): LogEntry => ({ seq, type: "fell", playerId: "p" });
  const found = (seq: number): LogEntry => ({
    seq,
    type: "searched",
    playerId: "p",
    place: "market",
    items: ["knife"],
  });
  it("keeps only what gets a popup and stays short", () => {
    expect(enqueue([], [moved(1), fell(2)])).toEqual([fell(2)]);
    const long = enqueue(
      [],
      Array.from({ length: 20 }, (_, i) => fell(i + 1)),
    );
    expect(long).toHaveLength(12);
    expect(long[0]?.seq).toBe(1);
  });
  it("never drops a card and gives it its whole time", () => {
    const cards = Array.from({ length: 15 }, (_, i) => found(i + 1));
    expect(enqueue([], cards)).toHaveLength(15);
    expect(enqueue([fell(100)], [...cards, fell(101)]).filter(isCardDraw)).toHaveLength(15);
    expect(noticeDuration(found(1), 9)).toBe(CARD_SHOW_MS);
    expect(noticeDuration(fell(1), 9)).toBe(500);
  });
  it("puts an attack on the screen at once, with time for the dice", () => {
    const attack: LogEntry = {
      type: "attacked",
      playerId: "a",
      weapon: "pipe",
      from: "school",
      place: "school",
      dice: [6, 1],
      hits: 4,
      kills: [],
      friendly: [],
      seq: 9,
    };
    expect(enqueue([found(1), fell(2)], [fell(8), attack, fell(10)])).toEqual([attack, fell(10)]);
    expect(noticeDuration(attack, 9)).toBe(DICE_SHOW_MS);
    expect(DICE_SHOW_MS).toBeGreaterThan(DICE_THROW_MS);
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
  const view = (
    installed: number,
    broadcast: HostView["progress"]["broadcast"],
    floor = true,
    escape = false,
  ) => ({
    gate: "s5-0" as const,
    progress: { id: "radio" as const, installed, broadcast, escape, samples: [], research: 0 },
    round: 3,
    crewNeeded: 2,
    survivors: [],
    places: floor
      ? [
          {
            id: "police" as const,
            noise: 0,
            groups: 0, trap: null,
            floor: [{ id: 1, kind: "antenna" as const, charges: null }],
          },
        ]
      : [],
  });
  it("follows the mission", () => {
    expect(nextStep(view(0, null))).toContain("a Peça de Antena que falta");
    expect(nextStep(view(2, null, false))).toContain("Levem o que falta ao Estúdio");
    expect(nextStep(view(3, { from: 4, held: 0 }))).toContain("próxima rodada");
    expect(nextStep(view(3, { from: 3, held: 0 }))).toContain("de pé");
    expect(nextStep(view(3, { from: 3, held: 2 }, false, true))).toContain("à saída");
  });
});

const zombieCard = (
  zombies: Partial<Record<Zombie["kind"], number>>,
  reason: "house" | "arrival" = "arrival",
  place: "s8-3" | "cells" = "s8-3",
): Extract<LogEntry, { type: "zombie_card" }> => ({
  seq: 1,
  type: "zombie_card",
  reason,
  playerId: reason === "house" ? "p" : null,
  place,
  card: "pair",
  danger: 1,
  zombies,
});

describe("beforeCards", () => {
  it("hides the groups whose card was not shown yet", () => {
    const zombie = (id: number): Zombie => ({ id, kind: "walker", place: "s8-3", health: 1 });
    const shown = { ...zombieCard({ walker: 1 }), seq: 1 };
    const waiting = { ...zombieCard({ walker: 2 }), seq: 2 };
    const view = {
      zombies: [4, 1, 3, 2].map(zombie),
      log: [shown, waiting],
    } as unknown as HostView;
    const seen = beforeCards(view, [waiting]);
    expect(seen.zombies.map((z) => z.id)).toEqual([1, 2]);
    expect(seen.log).toEqual([shown]);
    expect(beforeCards(view, [])).toBe(view);
  });
  it("hides the rooms of a house whose card is still in the queue", () => {
    const waiting = { ...zombieCard({ walker: 1 }, "house", "cells"), seq: 2 };
    const view = {
      zombies: [zombie(1, "walker"), zombie(2, "walker", { place: "cells" })],
      log: [waiting],
    } as unknown as HostView;
    expect(beforeRooms(view, [waiting])).toMatchObject({ zombies: [{ id: 1 }], log: [] });
    expect(beforeRooms(view, [])).toBe(view);
  });
});

const { entrances } = MAPS.grid;

describe("streets in the texts", () => {
  it("are never named: the map shows them", () => {
    const nameOf = () => "Ana";
    expect(
      eventText(
        { seq: 1, type: "moved", playerId: "a", from: "s2-2", to: "s2-1" },
        nameOf,
        entrances,
      ),
    ).toBeNull();
    expect(
      eventText(
        { type: "searched", playerId: "a", place: "s2-1", items: ["knife"], seq: 1 },
        nameOf,
        entrances,
      ),
    ).toBe("Ana vasculhou um carro e achou Faca");
  });
});

describe("agreement", () => {
  it("follows the total of zombies", () => {
    expect(eventText(zombieCard({ walker: 1 }), nameOf, entrances)).toBe(
      "Chegou 1 Errante pela entrada C",
    );
    expect(eventText(zombieCard({ walker: 2 }), nameOf, entrances)).toBe(
      "Chegaram 2 Errantes pela entrada C",
    );
    expect(eventText(zombieCard({ walker: 1, screamer: 1 }), nameOf, entrances)).toBe(
      "Chegaram 1 Gritador e 1 Errante pela entrada C",
    );
    expect(eventText(zombieCard({}), nameOf, entrances)).toBe("Não chegou ninguém pela entrada C");
    const moved: LogEntry = {
      seq: 2,
      type: "zombies_moved",
      kind: "walker",
      count: 1,
      ids: [1],
      from: "s8-3",
      to: "school",
    };
    expect(eventText(moved, nameOf, entrances)).toBe("1 Errante foi para a Biblioteca");
  });
});

describe("cards", () => {
  const searched: Extract<LogEntry, { type: "searched" }> = {
    seq: 1,
    type: "searched",
    playerId: "p",
    place: "market",
    items: ["knife", "bat"],
  };
  it("writes what was drawn", () => {
    expect(eventText(searched, nameOf, entrances)).toBe(
      "Ana vasculhou o Mercado e achou Faca e Taco",
    );
    expect(eventText(zombieCard({ walker: 2 }, "house", "cells"), nameOf, entrances)).toBe(
      "Ana abriu a Delegacia: 2 Errantes na Carceragem",
    );
    expect(
      eventText({ seq: 1, type: "decoy", playerId: "p", place: "s8-3" }, nameOf, entrances),
    ).toBe("Ana fez barulho na rua");
  });
  it("captions the card", () => {
    expect(drawCaption(searched, nameOf, entrances)).toEqual({
      title: "Ana encontrou",
      detail: "Escolhe uma",
    });
    expect(drawCaption(zombieCard({}, "house", "cells"), nameOf, entrances)).toEqual({
      title: "Ana abriu a Delegacia",
      detail: "Carceragem: ninguém",
    });
    expect(drawCaption(zombieCard({ walker: 1 }), nameOf, entrances).title).toBe("Entrada C");
  });
  it("separates the cards of the survivors from the ones of the horde", () => {
    const events = [zombieCard({}), zombieCard({}, "house", "cells"), searched];
    expect(events.map(isNotice)).toEqual([false, true, true]);
    expect(arrivalCards(events)).toEqual([events[0]]);
  });
  it("prints the numbers of the item", () => {
    expect(itemFacts("rifle", 2)).toEqual([
      "2 dados",
      "Acerta com 3+",
      "Dano 2",
      "Barulho 3",
      "Distância 1 a 2",
      "Cargas 2/5",
    ]);
    expect(itemFacts("knife")).toContain("No próprio local");
    expect(itemFacts("vest")).toContain("Absorve 3/3");
  });
});

describe("signs beside the board", () => {
  const { layout } = MAPS.grid;
  it("are at the middle of the longer side of the street", () => {
    expect(gateMark(layout, [0, 0, 2, 0.17])).toEqual({ side: "top", x: 1, y: 0 });
    expect(gateMark(layout, [3.83, 0.17, 4, 1.83])).toMatchObject({ side: "right", x: 4 });
    expect(gateMark(layout, [2, 1.83, 4, 2])).toEqual({ side: "bottom", x: 3, y: 2 });
  });
  it.each(Object.entries(MAPS))("are on the border for every possible gate of %s", (_, map) => {
    for (const place of [...gatePlaces(map), ...map.entrances]) {
      const box = map.layout.areas[place];
      if (!box) throw new Error(place);
      expect(borderSides(map.layout, box)).toContain(gateMark(map.layout, box).side);
    }
  });
  it("ask for room only on the sides where they are", () => {
    const room = signRoom(layout, ["s1-0", "s8-3"]);
    expect([room.left, room.bottom]).toEqual([0, 0]);
    expect(room.top).toBeGreaterThan(3.6);
    expect(room.right).toBeGreaterThan(5);
  });
});

describe("pieceOverlap", () => {
  const room = [0.17, 0.17, 0.55, 0.83] as const;
  it("only starts when the pieces no longer fit side by side", () => {
    expect(pieceOverlap(1, room)).toBe(0);
    expect(pieceOverlap(18, room)).toBe(0);
    expect(pieceOverlap(24, room)).toBeGreaterThan(0);
    expect(pieceOverlap(3, [0, 0, 0.17, 0.17])).toBeGreaterThan(0);
    expect(pieceOverlap(30, [0, 0, 0.17, 0.17])).toBeLessThan(1);
  });
});

describe("pieceRoom", () => {
  it("lets a crowd out of the board only at the crossings of the border", () => {
    const edge = [0.83, 1.83, 1, 2.17] as const;
    expect(pieceRoom(3, edge)).toBe(edge);
    expect(pieceRoom(9, edge)).toEqual([0.83, 1.83, expect.closeTo(1.17), 2.17]);
    const middle = [0.83, 0.83, 1.17, 1.17] as const;
    expect(pieceRoom(20, middle)).toEqual(middle);
    const street = [0.17, 0, 0.83, 0.17] as const;
    expect(pieceRoom(20, street)).toBe(street);
  });
});
