import { describe, expect, it } from "vitest";
import { EVENT_IDS, GROUPS_BY_PLAYERS, type EventId } from "./constants";
import { placeOf } from "./map";
import { BANDSTAND, CENTER, HARBOR, Table } from "./test-helpers";

/** Round 2, with this event. */
function withEvent(event: EventId, players = 2) {
  const t = new Table(players).start().quiet();
  t.state.eventDeck = [event];
  t.endRound();
  expect(t.state).toMatchObject({ round: 2, event: { id: event } });
  t.state.unexplored = [];
  return t;
}

describe("events", () => {
  it("come one per round, from the second one, and the pile starts over", () => {
    const t = new Table().start().quiet();
    for (const s of t.state.survivors) s.health = s.maxHealth = 500;
    t.state.eventDeck = [...EVENT_IDS];
    expect(t.host().event).toBeNull();
    const seen: string[] = [];
    for (let round = 2; round <= 13; round++) {
      t.quiet().endRound();
      seen.push(t.state.event?.id ?? "none");
    }
    expect(seen).toEqual(EVENT_IDS);
    t.quiet().endRound();
    expect(EVENT_IDS).toContain(t.state.event?.id);
    expect(t.state.eventDeck).toHaveLength(EVENT_IDS.length - 1);
  });

  it("silence: one group less, even none", () => {
    expect(withEvent("silence", 4).state.groups).toHaveLength((GROUPS_BY_PLAYERS[4] ?? 0) - 1);
    expect(withEvent("silence", 2).state.groups).toEqual([]);
  });

  it("car alarm: noise in a street with a car", () => {
    const t = withEvent("car_alarm");
    const place = t.state.event?.place;
    expect(t.state.layout.cars).toContain(place);
    expect(place && t.state.noise[place]).toBe(4);
  });

  it("fog: weapons reach one step", () => {
    const t = withEvent("fog").put("a", CENTER);
    t.zombie("walker", HARBOR);
    t.item("a", "rifle");
    expect(t.turn("a").view("a").actions?.attacks[0]?.targets).toEqual([]);
    t.zombie("walker", BANDSTAND);
    expect(t.view("a").actions?.attacks[0]?.targets.map((x) => x.place)).toEqual([BANDSTAND]);
  });

  it("blackout: searching costs 2", () => {
    const t = withEvent("blackout").put("a", "school");
    expect(t.turn("a").view("a").actions?.search).toMatchObject({ energy: 2, blocked: null });
    t.do("a", { type: "search" });
    expect(t.survivor("a").energy).toBe(1);
  });

  it("rain: every action makes 1 less noise", () => {
    const t = withEvent("rain").put("a", CENTER);
    expect(t.turn("a").view("a").actions?.shout.noise).toBe(2);
    t.do("a", { type: "shout" });
    expect(t.state.noise[CENTER]).toBe(2);
    t.put("a", "school").do("a", { type: "search" });
    expect(t.state.noise.school).toBeUndefined();
  });

  it("box: a bandage and ammo from the pile, on the floor of a building", () => {
    const t = new Table().start().quiet();
    const cards = t.state.itemDeck.length;
    t.state.eventDeck = ["box"];
    t.endRound();
    const place = t.state.event?.place;
    expect(place && placeOf(place).building).toBe(place);
    expect(place && t.state.floor[place]?.map((i) => i.kind)).toEqual(
      place === "market" ? expect.arrayContaining(["bandage", "ammo"]) : ["bandage", "ammo"],
    );
    expect(t.state.itemDeck).toHaveLength(cards - 2);
  });

  it("adrenaline and breath: only for who is standing", () => {
    for (const [event, health, energy] of [
      ["adrenaline", 3, 4],
      ["breath", 4, 3],
    ] as const) {
      const t = new Table(3).start().quiet();
      t.survivor("a").health = 3;
      Object.assign(t.survivor("b"), { status: "down", health: 0, downRound: 1, falls: 1 });
      t.state.eventDeck = [event];
      t.endRound();
      expect(t.survivor("a")).toMatchObject({ health, energy });
      expect(t.survivor("b")).toMatchObject({ health: 0, energy: 3 });
      expect(t.survivor("c").health).toBe(6);
    }
  });

  it("hinges: closed doors lose 1, down to being destroyed; reinforced ones don't", () => {
    const t = new Table().start().quiet();
    const door = t.door(CENTER, "school");
    const [strong, weak] = t.state.doors.filter((d) => d !== door);
    Object.assign(strong ?? {}, { state: "reinforced", hp: 6 });
    Object.assign(weak ?? {}, { hp: 1 });
    t.state.eventDeck = ["hinges"];
    t.endRound();
    expect([door.hp, strong?.hp, weak?.state]).toEqual([2, 6, "destroyed"]);
  });

  it("restless: walkers move twice, and still don't bite on arrival", () => {
    const t = withEvent("restless").put("a", CENTER).put("b", CENTER);
    t.state.groups = [];
    const walker = t.zombie("walker", HARBOR);
    t.endRound();
    expect(walker.place).toBe(CENTER);
    expect(t.events("bitten")).toEqual([]);
  });

  it("roadblock: nobody comes by the closed entrance", () => {
    for (let i = 0; i < 5; i++) {
      const t = withEvent("roadblock", 6);
      expect(t.state.groups).toHaveLength(GROUPS_BY_PLAYERS[6] ?? 0);
      expect(t.state.groups).not.toContain(t.state.event?.place);
    }
  });

  it("cry: a screamer besides the groups", () => {
    const t = withEvent("cry");
    t.state.groups = [];
    const place = t.state.event?.place;
    expect(t.host().places.find((p) => p.id === place)?.groups).toBe(1);
    t.endRound();
    expect(t.state.zombies.map((z) => [z.kind, z.place])).toEqual([["screamer", place]]);
  });
});
