import { describe, expect, it } from "vitest";
import { CLOSED_DOOR_HP } from "./constants";
import {
  BLOCKS,
  costs,
  doorIds,
  gatePlaces,
  isCrossing,
  isSearchable,
  isStreet,
  borderSides,
  crosswalks,
  emptyCorner,
  MAPS,
  MISSIONS,
  onBlock,
  neighbors,
  placeOf,
  sideOf,
  walkDistances,
  wayTo,
  zombieDistances,
  zombieNextStep,
  type Door,
  type DoorState,
  type PlaceId,
} from "./map";

const { layout } = MAPS.grid;
const doors = (changes: Partial<Record<string, DoorState>> = {}, of = layout): Door[] =>
  doorIds(of).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: changes[id] ?? "closed", hp: CLOSED_DOOR_HP };
  });

describe.each(Object.entries(MAPS))("map %s", (_, map) => {
  const { places, areas, links, blocks, cars } = map.layout;

  it("has every block once, so that any mission can be played on it", () => {
    expect(blocks.filter((id) => id !== null).sort()).toEqual(Object.keys(BLOCKS).sort());
    for (const { objective, items } of Object.values(MISSIONS))
      for (const place of [objective, ...items.map((i) => i.place)]) expect(places).toContain(place);
  });

  it("covers every block with places that never overlap, and nothing else but the inner corners", () => {
    const boxes = places.map((p) => areas[p] ?? [0, 0, 0, 0]);
    const covering = (x: number, y: number) =>
      boxes.filter(([l, t, r, b]) => x > l && x < r && y > t && y < b).length;
    for (let x = 0.05; x < map.layout.columns; x += 0.1)
      for (let y = 0.05; y < map.layout.rows; y += 0.1)
        {
          const corner = places.some((p) => {
            const empty = emptyCorner(map.layout, p);
            const [l, t, r, b] = areas[p] ?? [0, 0, 0, 0];
            const inside = x > l && x < r && y > t && y < b;
            return inside && empty?.right === x > (l + r) / 2 && empty.bottom === y > (t + b) / 2;
          });
          expect([x, y, covering(x, y)]).toEqual([x, y, onBlock(map.layout, x, y) || corner ? 1 : 0]);
        }
  });

  it("paints the crosswalks only on the street, one at each end of a stretch", () => {
    const strips = crosswalks(map.layout);
    const streetLinks = links.filter(({ a, b }) => isStreet(a) && isStreet(b));
    expect(strips).toHaveLength(streetLinks.length);
    expect(streetLinks.every(({ a, b }) => isCrossing(a) !== isCrossing(b))).toBe(true);
    for (const { box: [l, t, r, b] } of strips)
      for (const x of [l + 0.01, r - 0.01])
        for (const y of [t + 0.01, b - 0.01]) expect(onBlock(map.layout, x, y)).toBe(true);
  });

  it("has at most one way out on each side of every place", () => {
    for (const place of places) {
      const sides = neighbors(map.layout, place).map((next) =>
        sideOf(map.layout, place, next),
      );
      expect([place, [...new Set(sides)]]).toEqual([place, sides]);
    }
  });

  it("gives every door of the blocks a way out, and reaches every place", () => {
    const inBlocks = blocks.reduce((sum, id) => sum + (id ? (BLOCKS[id].doors?.length ?? 0) : 0), 0);
    expect(links.filter((l) => l.door)).toHaveLength(inBlocks);
    const open = doors(
      Object.fromEntries(doorIds(map.layout).map((id) => [id, "open"])),
      map.layout,
    );
    expect(walkDistances(map.layout, open, places[0] ?? "plaza").size).toBe(places.length);
  });

  it("puts doors exactly between buildings and the outside", () => {
    for (const { a, b, door } of links) {
      const [from, to] = [placeOf(a).building, placeOf(b).building];
      expect(door !== null).toBe((from === null) !== (to === null));
      if (from && to) expect(from).toBe(to);
    }
  });

  it("uses places of its own map", () => {
    for (const place of [...map.entrances, ...cars])
      expect(places).toContain(place);
  });

  it("has gates on the border, away from the horde and without a car", () => {
    const gates = gatePlaces(map);
    for (const place of [...gates, ...map.entrances])
      expect(borderSides(map.layout, areas[place] ?? [0, 0, 0, 0])).not.toEqual([]);
    expect(gates.length).toBeGreaterThan(1);
    for (const gate of gates) {
      expect(isCrossing(gate) || cars.includes(gate)).toBe(false);
      const away = costs(map.layout, gate, () => 1);
      for (const entrance of map.entrances)
        expect(away.get(entrance)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("streets", () => {
  it("are cut into crossings and stretches", () => {
    expect(isCrossing("s2-2")).toBe(true);
    expect(isCrossing("s3-2")).toBe(false);
    expect([...neighbors(layout, "s2-2")].sort()).toEqual(["s1-2", "s2-1", "s3-2"]);
    expect([...neighbors(layout, "s3-2")].sort()).toEqual(["s2-2", "s4-2", "school"]);
    expect(placeOf("s3-2").name).toBe("rua");
  });

  it("don't cross the hospital, that takes two blocks", () => {
    expect(layout.places).not.toContain("s2-3");
    expect(neighbors(layout, "hall")).toEqual(["hospital", "ward"]);
  });

  it("are shut by the barriers of the gas station", () => {
    expect([...neighbors(layout, "pumps")].sort()).toEqual(["gas", "s6-3", "yard"]);
    expect([...neighbors(layout, "yard")].sort()).toEqual(["garage", "pumps", "s8-3"]);
  });

  it("can be searched only with a car", () => {
    for (const place of layout.places)
      expect(isSearchable(layout, place)).toBe(
        isStreet(place) ? layout.cars.includes(place) : placeOf(place).building !== null,
      );
  });
});

describe("sides", () => {
  it("point at the border shared with each neighbour, and back", () => {
    expect(sideOf(layout, "s3-2", "school")).toBe("top");
    expect(sideOf(layout, "hall", "ward")).toBe("right");
    const back = { left: "right", right: "left", top: "bottom", bottom: "top" } as const;
    for (const { a, b } of layout.links)
      expect(sideOf(layout, b, a)).toBe(back[sideOf(layout, a, b)]);
  });

  it("tell the way to a place", () => {
    expect(wayTo(layout, "s3-2", "s3-2")).toEqual([]);
    expect(wayTo(layout, "s3-2", "s5-2")).toEqual([{ side: "right", steps: 2 }]);
    expect(wayTo(layout, "s2-0", "s3-2")).toEqual([
      { side: "bottom", steps: 2 },
      { side: "right", steps: 1 },
    ]);
  });
});

describe("distances", () => {
  it("survivors never go through closed doors", () => {
    expect([...walkDistances(layout, doors(), "school").keys()]).toEqual(["school", "classroom"]);
    const free = walkDistances(layout, doors({ "school|s3-2": "open" }), "school");
    expect(free.get("s3-2")).toBe(1);
    expect(free.get("s2-0")).toBe(4);
    expect(free.has("police")).toBe(false);
  });

  it("zombies pay 1, 3 and 5", () => {
    const from = zombieDistances(
      layout,
      doors({ "school|s3-2": "reinforced", "cells|s5-2": "destroyed" }),
      "s3-2",
    );
    expect(from.get("s4-2")).toBe(1);
    expect(from.get("cells")).toBe(3);
    expect(from.get("market")).toBe(5);
    expect(from.get("school")).toBe(5);
  });

  it("breaks path ties by the order of the layout", () => {
    expect(zombieNextStep(layout, doors(), "s1-2", "s5-2")).toBe("s2-2");
    expect(zombieNextStep(layout, doors(), "s2-0", "s2-0")).toBeNull();
  });
});
