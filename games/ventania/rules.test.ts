/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { describe, expect, it } from "vitest";
import { buildOptions } from "./build";
import { bundle, total } from "./bundle";
import { ABSENT_STEP_MS, BASE_COST, MAX_ROUNDS, TURN_CHOICES, TURN_RESUME_MS } from "./constants";
import { baseAt, boardMap, cloudIsFree, crowdedClouds, prestigeOf, victimsAt } from "./network";
import {
  applyInput,
  handleTimeout,
  limitOf,
  parseInput,
  playerDropped,
  playerReturned,
  produce,
  removeSeat,
} from "./rules";
import { match, rig, turnOf, type Match } from "./test-helpers";
import { RESOURCES } from "./types";

/** An isle with a base of `owner`, and its number. */
function isleOf(m: Match, owner: string) {
  const map = boardMap(m.state);
  const base = m.state.bases.find((b) => b.playerId === owner)!;
  const isleId = map.cloud(base.cloudId)!.isles.find((id) => m.state.isles[id]?.number)!;
  return { base, isleId, isle: m.state.isles[isleId]! };
}

describe("setup", () => {
  it("has no time limit by default, and only the leader chooses it and starts", () => {
    const m = match(3, 1, null);
    expect(m.state).toMatchObject({ phase: "setup", turnSeconds: null, deadlineAt: null });
    expect(m.send("p1", { type: "set_time", turnSeconds: 90 }).ok).toBe(false);
    expect(m.send("p1", { type: "start" }).ok).toBe(false);
    expect(m.send("p0", { type: "set_time", turnSeconds: 180 }).ok).toBe(true);
    expect(m.send("p0", { type: "start" }).ok).toBe(true);
    expect(m.state).toMatchObject({ phase: "placement", turnSeconds: 180 });
    expect(m.send("p0", { type: "set_time", turnSeconds: null }).ok).toBe(false);
  });

  it("the other choices follow the time of the turn", () => {
    const { state } = match(3, 1, 90);
    const limits = () =>
      (["roll", "tribute", "guardian", "turn", "placement"] as const).map((p) => limitOf(state, p));
    expect(limits()).toEqual([15_000, 30_000, 30_000, 90_000, null]);
    state.turnSeconds = 180;
    expect(limits()).toEqual([30_000, 60_000, 60_000, 180_000, null]);
    state.turnSeconds = null;
    expect(limits()).toEqual([null, null, null, null, null]);
  });
});

describe("without a time limit", () => {
  it("no choice of a turn has a clock, and the flute gives it back without one", () => {
    const m = turnOf(3, 1, null);
    expect(m.state.deadlineAt).toBeNull();
    m.state.inventions[m.me] = [{ id: "flute-1", kind: "flute" }];
    m.send(m.me, { type: "play_invention", cardId: "flute-1" });
    expect(m.state).toMatchObject({ phase: "guardian", deadlineAt: null });
    const isleId = boardMap(m.state).isles.find(
      (i) => i.id !== m.state.guardian && victimsAt(m.state, i.id, m.me).length === 0,
    )!.id;
    m.send(m.me, { type: "move_guardian", isleId, victimId: null });
    expect(m.state).toMatchObject({ phase: "turn", deadlineAt: null });
    m.send(m.me, { type: "end_turn" });
    expect(m.state).toMatchObject({ phase: "roll", deadlineAt: null });
  });

  it("still moves on without who dropped on their turn, and stops the clock when they return", () => {
    const m = turnOf(3, 1, null);
    playerDropped(m.state, m.me, m.ctx);
    expect(m.state.deadlineAt).toBe(m.ctx.now + ABSENT_GRACE_MS);
    playerReturned(m.state, m.me, m.ctx);
    expect(m.state).toMatchObject({ deadlineAt: null, absentClock: false });
  });

  it("the tribute waits for who is here and collects only from who dropped", () => {
    const m = match(3, 1, null);
    m.until("roll");
    const me = m.state.activeId!;
    const [here, gone] = m.state.seatIds.filter((id) => id !== me) as [string, string];
    m.give(me, {});
    m.give(here, { cloth: 8 });
    m.give(gone, { amber: 8 });
    rig(m, 3, 4);
    m.send(me, { type: "roll" });
    m.ctx.now = m.state.deadlineAt!;
    handleTimeout(m.state, m.ctx);
    expect(m.state).toMatchObject({ phase: "tribute", deadlineAt: null });
    playerDropped(m.state, gone, m.ctx);
    expect(m.state.deadlineAt).toBe(m.ctx.now + ABSENT_GRACE_MS);
    m.ctx.now = m.state.deadlineAt!;
    handleTimeout(m.state, m.ctx);
    expect(m.state.tribute).toEqual({ [here]: 4 });
    expect(m.state.hands[gone]).toEqual(bundle({ amber: 4 }));
    expect(m.state).toMatchObject({ phase: "tribute", deadlineAt: null });
    m.send(here, { type: "pay_tribute", give: bundle({ cloth: 4 }) });
    expect(m.state).toMatchObject({ phase: "guardian", deadlineAt: null });
  });
});

describe("placement", () => {
  it("goes around and back, and only the second outpost gives resources", () => {
    const m = match(3);
    m.until("placement");
    const [a, b, c] = m.state.turnOrder as [string, string, string];
    expect(m.state.placementQueue).toEqual([a, b, c, c, b, a]);
    for (let turn = 0; turn < 6; turn++) {
      const id = m.state.placementQueue[0]!;
      const cloud = boardMap(m.state).clouds.find((x) => cloudIsFree(m.state, x.id))!;
      const result = m.send(id, { type: "place", cloudId: cloud.id, edgeId: cloud.edges[0]! });
      expect(result.ok).toBe(true);
      const touching = cloud.isles.filter((i) => m.state.isles[i]?.resource).length;
      expect(total(m.state.hands[id]!)).toBe(turn < 3 ? 0 : touching);
    }
    expect(m.state).toMatchObject({ phase: "roll", activeId: a, round: 1 });
  });

  it("refuses a cloud next to another base and a bridge that doesn't leave the cloud", () => {
    const m = match(3);
    m.until("placement");
    const [first, second] = m.state.placementQueue as [string, string];
    const map = boardMap(m.state);
    const cloud = map.cloud("c10")!;
    const far = map.edges.find((e) => e.a !== "c10" && e.b !== "c10")!;
    expect(m.send(first, { type: "place", cloudId: "c10", edgeId: far.id }).ok).toBe(false);
    expect(m.send(first, { type: "place", cloudId: "c10", edgeId: cloud.edges[0]! }).ok).toBe(true);
    const near = map.cloud(cloud.neighbours[0]!)!;
    const edge = near.edges.find((e) => e !== cloud.edges[0])!;
    expect(m.send(second, { type: "place", cloudId: near.id, edgeId: edge }).ok).toBe(false);
  });

  it("marks the neighbours of a base, and only them, as too close", () => {
    const m = match(3);
    m.until("placement");
    expect(crowdedClouds(m.state)).toEqual([]);
    const cloud = boardMap(m.state).cloud("c10")!;
    m.send(m.state.placementQueue[0]!, {
      type: "place",
      cloudId: cloud.id,
      edgeId: cloud.edges[0]!,
    });
    expect(crowdedClouds(m.state).sort()).toEqual([...cloud.neighbours].sort());
  });
});

describe("dice", () => {
  it("only the active player rolls, and everyone around the isle produces by level", () => {
    const m = turnOf();
    const owner = m.others[0]!;
    const { base, isleId, isle } = isleOf(m, owner);
    base.kind = "citadel";
    m.state.guardian = boardMap(m.state).lairId;
    produce(m.state, isle.number!);
    expect(m.state.production).toContainEqual({
      isleId,
      cloudId: base.cloudId,
      playerId: owner,
      resource: isle.resource,
      amount: 3,
    });
    expect(m.state.hands[owner]![isle.resource!]).toBeGreaterThanOrEqual(3);
    expect(m.send(m.others[0]!, { type: "roll" }).ok).toBe(false);
  });

  it("the Guardian's isle gives nothing", () => {
    const m = turnOf();
    const { isleId, isle } = isleOf(m, m.others[0]!);
    m.state.guardian = isleId;
    produce(m.state, isle.number!);
    expect(m.state.production.some((p) => p.isleId === isleId)).toBe(false);
  });
});

describe("a 7", () => {
  function seven(hands: Record<number, Parameters<Match["give"]>[1]>) {
    const m = match(3);
    m.until("roll");
    const me = m.state.activeId!;
    const others = m.state.seatIds.filter((id) => id !== me);
    [me, ...others].forEach((id, i) => m.give(id, hands[i] ?? {}));
    rig(m, 3, 4);
    m.send(me, { type: "roll" });
    expect(m.state).toMatchObject({ phase: "dice", dice: [3, 4], production: [] });
    handleTimeout(m.state, m.ctx);
    return { ...m, me, others };
  }

  it("charges half of the hands above 7, then the Guardian moves", () => {
    const m = seven({ 0: { cloth: 7 }, 1: { cloth: 5, amber: 4 } });
    const rich = m.others[0]!;
    expect(m.state.tribute).toEqual({ [rich]: 4 });
    expect(m.send(rich, { type: "pay_tribute", give: bundle({ cloth: 3 }) }).ok).toBe(false);
    expect(m.send(rich, { type: "pay_tribute", give: bundle({ glass: 4 }) }).ok).toBe(false);
    expect(m.send(rich, { type: "pay_tribute", give: bundle({ cloth: 4 }) }).ok).toBe(true);
    expect(m.state.hands[rich]).toEqual(bundle({ cloth: 1, amber: 4 }));
    expect(m.state.phase).toBe("guardian");
  });

  it("collects from who doesn't choose, by the clock", () => {
    const m = seven({ 1: { cloth: 9 } });
    handleTimeout(m.state, m.ctx);
    expect(m.state.hands[m.others[0]!]).toEqual(bundle({ cloth: 5 }));
    expect(m.state.phase).toBe("guardian");
  });

  it("skips the tribute when nobody has too much; steals 1 and tells only the two", () => {
    const m = seven({ 1: { glass: 2 } });
    expect(m.state.phase).toBe("guardian");
    const victim = m.others[0]!;
    const { isleId } = isleOf(m, victim);
    const move = { type: "move_guardian", isleId } as const;
    expect(m.send(m.me, { ...move, victimId: null }).ok).toBe(false);
    expect(m.send(m.me, { ...move, victimId: m.others[1]! }).ok).toBe(false);
    m.state.notices = {};
    expect(m.send(m.me, { ...move, victimId: victim }).ok).toBe(true);
    expect(m.state).toMatchObject({ phase: "turn", guardian: isleId });
    expect(m.state.hands[m.me]).toEqual(bundle({ glass: 1 }));
    expect(m.state.hands[victim]).toEqual(bundle({ glass: 1 }));
    expect(Object.keys(m.state.notices).sort()).toEqual([m.me, victim].sort());
  });

  it("must leave the isle where it is, and may go to an isle with nobody", () => {
    const m = seven({});
    const { guardian } = m.state;
    expect(m.send(m.me, { type: "move_guardian", isleId: guardian, victimId: null }).ok).toBe(
      false,
    );
    const quiet = boardMap(m.state).isles.find(
      (i) => i.id !== guardian && victimsAt(m.state, i.id, m.me).length === 0,
    )!;
    expect(m.send(m.me, { type: "move_guardian", isleId: quiet.id, victimId: null }).ok).toBe(true);
  });

  it("goes home alone when the clock runs out", () => {
    const m = seven({});
    m.state.guardian = "i0-0";
    handleTimeout(m.state, m.ctx);
    expect(m.state).toMatchObject({ phase: "turn", guardian: boardMap(m.state).lairId });
  });
});

describe("building", () => {
  const rich = { cloth: 9, copper: 9, seeds: 9, glass: 9, amber: 9 };

  it("upgrades outpost, village and citadel in order, paying each cost", () => {
    const m = turnOf();
    const { cloudId } = m.state.bases.find((b) => b.playerId === m.me)!;
    m.give(m.me, rich);
    const up = (kind: "village" | "citadel") =>
      m.send(m.me, { type: "build", action: { kind, cloudId } }).ok;
    const before = prestigeOf(m.state, m.me);
    expect(up("citadel")).toBe(false);
    expect(up("village")).toBe(true);
    expect(m.state.hands[m.me]!.amber).toBe(9 - BASE_COST.village.amber);
    expect(up("village")).toBe(false);
    expect(up("citadel")).toBe(true);
    expect(baseAt(m.state, cloudId)?.kind).toBe("citadel");
    expect(prestigeOf(m.state, m.me)).toBe(before + 3);
  });

  it("needs the network for bridges and outposts, and the money", () => {
    const m = turnOf();
    const map = boardMap(m.state);
    const mine = m.state.bridges.find((b) => b.playerId === m.me)!;
    const theirs = m.state.bridges.find((b) => b.playerId !== m.me)!;
    const end = [map.edge(mine.edgeId)!.a, map.edge(mine.edgeId)!.b].find(
      (c) => !baseAt(m.state, c),
    )!;
    const edgeId = map.cloud(end)!.edges.find((e) => !m.state.bridges.some((b) => b.edgeId === e))!;
    const bridge = (id: string) =>
      m.send(m.me, { type: "build", action: { kind: "bridge", edgeId: id } });
    expect(bridge(edgeId)).toEqual({ ok: false, error: "Falta 1 Tecido e 1 Cobre" });
    m.give(m.me, rich);
    expect(bridge(theirs.edgeId).ok).toBe(false);
    expect(bridge(edgeId).ok).toBe(true);
    // The end of my bridge is next to my own base: too close for an outpost.
    expect(m.send(m.me, { type: "build", action: { kind: "outpost", cloudId: end } }).ok).toBe(
      false,
    );
    // And the phone says why, until the network goes one bridge further.
    const outpost = () => buildOptions(m.state, m.me).find((o) => o.kind === "outpost")!;
    m.state.bridges = m.state.bridges.filter((b) => b.playerId !== m.me || b === mine);
    m.state.bases = m.state.bases.filter((b) => b.playerId === m.me).slice(0, 1);
    const home = m.state.bases[0]!.cloudId;
    const [first] = map.cloud(home)!.edges;
    const next = map.cloud(home)!.neighbours[0]!;
    m.state.bridges = [{ edgeId: first!, playerId: m.me }];
    expect(outpost().blocked).toMatch(/Faça mais uma ponte/);
    const onward = map.cloud(next)!.edges.find((e) => e !== first)!;
    m.state.bridges.push({ edgeId: onward, playerId: m.me });
    expect(outpost()).toMatchObject({ blocked: null, targets: [expect.any(String)] });
  });

  it("only the active player builds", () => {
    const m = turnOf();
    m.give(m.others[0]!, rich);
    expect(m.send(m.others[0]!, { type: "build", action: { kind: "invention" } }).ok).toBe(false);
  });

  it("delivers an order once and replaces it at the end of the turn", () => {
    const m = turnOf();
    m.give(m.me, rich);
    const { card } = m.state.orders[0]!;
    const deliver = () =>
      m.send(m.me, { type: "build", action: { kind: "order", orderId: card.id } }).ok;
    const before = prestigeOf(m.state, m.me);
    expect(deliver()).toBe(true);
    expect(prestigeOf(m.state, m.me)).toBe(before + card.prestige);
    expect(deliver()).toBe(false);
    m.send(m.me, { type: "end_turn" });
    expect(m.state.orders.every((o) => o.deliveredBy === null)).toBe(true);
    expect(m.state.orders[0]!.card.id).not.toBe(card.id);
  });

  it("reaching the target ends the match at once", () => {
    const m = turnOf();
    m.give(m.me, rich);
    m.state.orderPrestige[m.me] = 9;
    const orderId = m.state.orders[0]!.card.id;
    m.send(m.me, { type: "build", action: { kind: "order", orderId } });
    expect(m.state.phase).toBe("final");
    expect(m.state.ranking![0]).toMatchObject({ playerId: m.me, winner: true });
  });
});

describe("turns", () => {
  it("follow the order, count rounds and stop at the last one", () => {
    const m = turnOf();
    const [a, b] = m.state.turnOrder;
    m.send(a!, { type: "end_turn" });
    expect(m.state).toMatchObject({ phase: "roll", activeId: b, round: 1, dice: null });
    m.until("final");
    expect(m.state.round).toBe(MAX_ROUNDS);
  });

  it("the flute opens the Guardian and gives the rest of the turn back", () => {
    const m = turnOf();
    m.state.inventions[m.me] = [{ id: "flute-1", kind: "flute" }];
    m.ctx.now += limitOf(m.state, "turn")! - 5_000;
    m.send(m.me, { type: "play_invention", cardId: "flute-1" });
    expect(m.state.phase).toBe("guardian");
    handleTimeout(m.state, m.ctx);
    expect(m.state).toMatchObject({ phase: "turn", phaseMs: TURN_RESUME_MS, activeId: m.me });
  });

  it("a repeated request does nothing", () => {
    const m = turnOf();
    m.give(m.me, { seeds: 2, glass: 2, amber: 2 });
    const input = { type: "build", action: { kind: "invention" }, reqId: "same" } as const;
    expect(applyInput(m.state, m.me, input, m.ctx).ok).toBe(true);
    expect(applyInput(m.state, m.me, input, m.ctx).ok).toBe(true);
    expect(m.state.inventions[m.me]).toHaveLength(1);
    expect(total(m.state.hands[m.me]!)).toBe(3);
  });
});

describe("connections", () => {
  it("waits the grace period once, then passes quickly until they are back", () => {
    const m = turnOf();
    playerDropped(m.state, m.me, m.ctx);
    expect(m.state.phaseMs).toBe(ABSENT_GRACE_MS);
    m.ctx.now = m.state.deadlineAt!;
    handleTimeout(m.state, m.ctx);
    while (m.state.activeId !== m.me || m.state.phase !== "roll") {
      m.ctx.now = m.state.deadlineAt!;
      handleTimeout(m.state, m.ctx);
    }
    expect(m.state.phaseMs).toBe(ABSENT_STEP_MS);
    playerReturned(m.state, m.me, m.ctx);
    expect(m.state.phaseMs).toBeGreaterThan(ABSENT_STEP_MS);
  });

  it("who leaves for good passes the turn, keeps the pieces on the map and can't win", () => {
    const m = turnOf(4);
    const bases = m.state.bases.length;
    const next = m.state.turnOrder[1];
    m.state.orderPrestige[m.me] = 20;
    removeSeat(m.state, m.me, m.ctx);
    expect(m.state).toMatchObject({ phase: "roll", activeId: next, round: 1 });
    expect(m.state.bases).toHaveLength(bases);
    m.until("final");
    expect(m.state.ranking!.find((r) => r.playerId === m.me)!.winner).toBe(false);
  });

  it("ends when a single seat is left", () => {
    const m = turnOf(3);
    for (const id of m.others) removeSeat(m.state, id, m.ctx);
    expect(m.state.phase).toBe("final");
  });
});

describe("parseInput", () => {
  const reqId = "r1";
  it("accepts well formed commands and drops extra fields", () => {
    expect(parseInput({ reqId, type: "roll", x: 1 })).toEqual({ reqId, type: "roll" });
    expect(parseInput({ reqId, type: "start" })).toEqual({ reqId, type: "start" });
    for (const turnSeconds of TURN_CHOICES) {
      const time = { reqId, type: "set_time", turnSeconds };
      expect(parseInput(time)).toEqual(time);
    }
    const move = { reqId, type: "move_guardian", isleId: "i0-0", victimId: null };
    expect(parseInput(move)).toEqual(move);
    const action = { kind: "village", cloudId: "c1" };
    expect(parseInput({ reqId, type: "build", action })).toEqual({ reqId, type: "build", action });
  });
  it.each([
    null,
    { type: "roll" },
    { reqId, type: "wind" },
    { reqId, type: "set_time" },
    { reqId, type: "set_time", turnSeconds: 1 },
    { reqId, type: "place", cloudId: 3, edgeId: "e" },
    { reqId, type: "move_guardian", isleId: "i0-0" },
    { reqId, type: "build", action: { kind: "castle", cloudId: "c1" } },
    { reqId, type: "pay_tribute", give: { cloth: -1 } },
    { reqId, type: "pay_tribute", give: Object.fromEntries(RESOURCES.map((r) => [r, 0.5])) },
    { reqId, type: "play_invention", cardId: "a", picks: ["gold"] },
  ])("rejects %j", (raw) => {
    expect(parseInput(raw)).toBeNull();
  });
});
