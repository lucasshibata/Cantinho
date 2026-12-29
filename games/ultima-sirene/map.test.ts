import { describe, expect, it } from "vitest";
import { CLOSED_DOOR_HP } from "./constants";
import {
  BLOCKS,
  doorIds,
  MISSIONS,
  neighbors,
  sideOf,
  PLACES,
  walkDistances,
  zombieDistances,
  zombieNextStep,
  type Door,
  type DoorState,
  type PlaceId,
} from "./map";

const { layout } = MISSIONS.radio;
const doors = (changes: Partial<Record<string, DoorState>> = {}): Door[] =>
  doorIds(layout).map((id) => {
    const [a, b] = id.split("|") as [PlaceId, PlaceId];
    return { id, a, b, state: changes[id] ?? "closed", hp: CLOSED_DOOR_HP };
  });

describe.each(Object.entries(MISSIONS))("mission %s", (_, mission) => {
  const { places, areas, links, blocks } = mission.layout;

  it("covers the whole map with places that never overlap", () => {
    const boxes = places.map((p) => areas[p] ?? [0, 0, 0, 0]);
    const covering = (x: number, y: number) =>
      boxes.filter(([l, t, r, b]) => x > l && x < r && y > t && y < b).length;
    for (let x = 0.05; x < mission.layout.columns; x += 0.1)
      for (let y = 0.05; y < mission.layout.rows; y += 0.1) expect([x, y, covering(x, y)]).toEqual([x, y, 1]);
  });

  it("gives every door of the blocks a way out, and reaches every place", () => {
    const inBlocks = blocks.reduce((sum, id) => sum + (BLOCKS[id].doors?.length ?? 0), 0);
    expect(links.filter((l) => l.door)).toHaveLength(inBlocks);
    const open = doorIds(mission.layout).map((id): Door => {
      const [a, b] = id.split("|") as [PlaceId, PlaceId];
      return { id, a, b, state: "open", hp: 1 };
    });
    expect(walkDistances(mission.layout, open, mission.start).size).toBe(places.length);
  });

  it("puts doors exactly between buildings and the outside", () => {
    for (const { a, b, door } of links)
      expect(door !== null).toBe((PLACES[a].building === null) !== (PLACES[b].building === null));
    for (const { a, b } of links) if (PLACES[a].building) expect([PLACES[a].building, null]).toContain(PLACES[b].building);
  });

  it("uses places of its own map", () => {
    const used = [mission.start, ...mission.entrances, ...mission.sleepers, ...mission.items.map((i) => i.place)];
    for (const place of used) expect(places).toContain(place);
  });
});

describe("mission radio", () => {
  it("joins the two blocks of the hospital by the hall", () => {
    expect(neighbors(layout, "hall")).toEqual(["hospital", "ward"]);
  });

  it("completes the streets between the blocks", () => {
    expect([...neighbors(layout, "center")].sort()).toEqual(["bandstand", "clock", "flowers", "mill", "post", "school"]);
  });
});

describe("sides", () => {
  it("point at the border shared with each neighbour, and back", () => {
    expect(sideOf(layout, "center", "school")).toBe("top");
    expect(sideOf(layout, "center", "flowers")).toBe("bottom");
    expect(sideOf(layout, "hall", "ward")).toBe("right");
    const back = { left: "right", right: "left", top: "bottom", bottom: "top" } as const;
    for (const { a, b } of layout.links) expect(sideOf(layout, b, a)).toBe(back[sideOf(layout, a, b)]);
  });
});

describe("distances", () => {
  it("survivors never go through closed doors", () => {
    expect([...walkDistances(layout, doors(), "school").keys()]).toEqual(["school", "classroom"]);
    const free = walkDistances(layout, doors({ "school|center": "open" }), "school");
    expect(free.get("center")).toBe(1);
    expect(free.get("harbor")).toBe(3);
    expect(free.has("police")).toBe(false);
  });

  it("zombies pay 1, 3 and 5", () => {
    const from = zombieDistances(layout, doors({ "school|center": "reinforced", "police|mill": "destroyed" }), "center");
    expect(from.get("bandstand")).toBe(1);
    expect(from.get("police")).toBe(2);
    expect(from.get("market")).toBe(4);
    expect(from.get("school")).toBe(5);
  });

  it("breaks path ties by the order of the layout", () => {
    expect(zombieNextStep(layout, doors(), "bandstand", "post")).toBe("center");
    expect(zombieNextStep(layout, doors(), "harbor", "center")).toBe("clock");
    expect(zombieNextStep(layout, doors(), "west", "west")).toBeNull();
  });
});
