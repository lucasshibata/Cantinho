/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
/** Seeded players pressing valid and invalid buttons for whole matches, checking the rules after each. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { CHARACTER_IDS, INVENTORY_SLOTS, MAX_ZOMBIES, type ItemKind } from "./constants";
import { MISSIONS, PLACE_IDS } from "./map";
import { applyInput, parseInput } from "./rules";
import { IDS, Table } from "./test-helpers";
import type { Actions, Input, Item, State } from "./types";

const CONSUMED: ReadonlySet<ItemKind> = new Set([
  "bandage", "medkit", "energy", "ammo", "fuel", "planks", "molotov", "alarm", "vest", "antenna",
]);

const allItems = (state: State): Item[] => [
  ...Object.values(state.stock).flat(),
  ...Object.values(state.floor).flat(),
  ...state.survivors.flatMap((s) => [...s.items, ...(s.pending?.type === "search" ? s.pending.options : [])]),
];

function checkInvariants(state: State, known: ReadonlyMap<number, ItemKind>): void {
  const fail = (what: string) => {
    throw new Error(`${what} (round ${state.round}, ${state.phase}, ${JSON.stringify(state.log.slice(-4))})`);
  };
  const items = allItems(state);
  const present = new Set(items.map((i) => i.id));
  if (present.size !== items.length) fail("duplicated item");
  if (items.some((i) => known.get(i.id) !== i.kind)) fail("item out of nowhere");
  for (const [id, kind] of known) if (!present.has(id) && !CONSUMED.has(kind)) fail(`lost ${kind}`);
  const antennas = items.filter((i) => i.kind === "antenna").length;
  if (antennas + state.progress.installed !== MISSIONS.radio.items.length) fail("antenna lost");
  for (const s of state.survivors) {
    if (!Number.isInteger(s.energy) || s.energy < 0) fail(`energy ${s.energy}`);
    if (s.health < 0 || s.health > s.maxHealth) fail(`health ${s.health}`);
    if ((s.status === "standing") !== s.health > 0) fail(`${s.status} with ${s.health}`);
    if (s.status === "dead" && (s.items.length > 0 || s.pending)) fail("dead with things");
    if ((s.items.length > INVENTORY_SLOTS) !== (s.pending?.type === "overflow")) fail(`${s.items.length} items`);
    if (s.pending && s.status !== "standing") fail("pending of who can't choose");
    if (!PLACE_IDS.includes(s.place)) fail("nowhere");
  }
  if (state.zombies.length > MAX_ZOMBIES + 1) fail(`${state.zombies.length} zombies`);
  if (state.zombies.some((z) => z.health <= 0)) fail("dead zombie walking");
  if (state.doors.some((d) => d.hp < 0 || (d.state === "destroyed") !== (d.hp === 0))) fail("door");
  if (new Set(state.offers.map((o) => o.fromId)).size !== state.offers.length) fail("two offers");
  if (state.phase === "survivors" && !state.survivors.some((s) => s.status === "standing")) fail("nobody standing");
  if (state.phase !== "setup" && state.endsAt === null) fail("no clock");
  if (state.phase === "final" && state.result === null) fail("no result");
}

interface Button {
  input: Input;
  blocked: string | null;
}

/** Every input the buttons of the phone can send. */
function buttons(actions: Actions): Button[] {
  return [
    ...actions.moves.map((o) => ({ input: { type: "move", to: o.to } as Input, blocked: o.blocked })),
    ...actions.doors.map((o) => ({ input: { type: o.what, door: o.door } as Input, blocked: o.blocked })),
    { input: { type: "search" }, blocked: actions.search.blocked },
    { input: { type: "shout" }, blocked: actions.shout.blocked },
    ...actions.attacks.flatMap((o) =>
      o.targets.flatMap((t) =>
        t.zombies.map((z) => ({
          input: { type: "attack", item: o.item, place: t.place, target: z.id } as Input,
          blocked: o.blocked,
        })),
      ),
    ),
    ...actions.uses.flatMap((o) => {
      const inputs: Input[] = [
        ...o.healTargets.map((targetId) => ({ type: "use" as const, item: o.item, targetId })),
        ...o.weapons.map((weapon) => ({ type: "use" as const, item: o.item, weapon })),
        ...o.places.map(({ place }) => ({ type: "use" as const, item: o.item, place })),
      ];
      // The energy drink has nothing to choose.
      return (inputs.length > 0 ? inputs : [{ type: "use" as const, item: o.item }]).map((input) => ({
        input,
        blocked: o.blocked,
      }));
    }),
    ...actions.give.to.map((to) => ({
      input: { type: "give", item: -1, toId: to.playerId } as Input,
      blocked: actions.give.blocked ?? to.blocked,
    })),
    ...actions.pickups.map((o) => ({ input: { type: "pickup", item: o.item } as Input, blocked: o.blocked })),
    ...actions.revives.map((o) => ({ input: { type: "revive", targetId: o.targetId } as Input, blocked: o.blocked })),
    ...actions.mission.map((o) => ({ input: { type: o.what, item: o.item } as Input, blocked: o.blocked })),
  ];
}

function checkButtons(t: Table, id: string, all: Button[]): void {
  const items = t.survivor(id).items;
  for (const { input, blocked } of all) {
    const real = input.type === "give" ? { ...input, item: items[0]?.id ?? -1 } : input;
    const copy = structuredClone(t.state);
    const result = applyInput(copy, id, real, { ...t.ctx(), random: seededRandom(1) });
    const what = `${id} ${JSON.stringify(real)} blocked=${blocked}`;
    expect(result.ok, `${what} ${result.ok ? "" : result.error}`).toBe(blocked === null);
    if (!result.ok) expect(JSON.stringify(copy), what).toBe(JSON.stringify(t.state));
  }
}

export function playMatch(seed: number, verify = true): State {
  const random = seededRandom(seed * 77 + 3);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
  const count = 2 + (seed % 5);
  const t = new Table(count, seed);
  t.state.picks.forEach((p, i) => (p.character = CHARACTER_IDS[i] ?? null));
  t.do("a", { type: "start" });
  // Longer lives for some seeds, so that late rounds and the colossus happen.
  if (seed % 2 === 0) for (const s of t.state.survivors) s.health = s.maxHealth = 40;
  // Some matches start with a part in hand, on the way to the transmission.
  if (seed % 3 === 0) {
    for (const [i, { place }] of MISSIONS.radio.items.entries()) {
      const s = t.state.survivors[i % t.state.survivors.length]!;
      s.items.push(...t.state.floor[place]!.splice(0));
      s.place = "radio";
    }
    t.state.zombies = t.state.zombies.filter((z) => z.place !== "radio");
  }
  const known = new Map(allItems(t.state).map((i) => [i.id, i.kind]));

  const junk = (): unknown => {
    const item = pick(allItems(t.state)).id;
    const playerId = pick(IDS);
    return pick<unknown>([
      { type: "move", to: pick(PLACE_IDS) },
      { type: pick(["open", "close", "reinforce"]), door: pick(t.state.doors).id },
      { type: pick(["drop", "pickup", "take", "install", "keep"]), item },
      { type: "attack", item, place: pick(PLACE_IDS), target: Math.floor(random() * t.state.nextId) },
      { type: "use", item, targetId: playerId, weapon: item, place: pick(PLACE_IDS) },
      { type: "give", item, toId: playerId },
      { type: "answer", offer: Math.floor(random() * t.state.nextId), accept: true },
      { type: "revive", targetId: playerId },
      { type: "character", character: "iris" },
      { type: "start" },
    ]);
  };

  let step = 0;
  for (; t.state.phase !== "final" && step < 6_000; step++) {
    const roll = random();
    const survivor = pick(t.state.survivors);
    const id = survivor?.playerId;
    if (t.state.phase === "horde" || !id) t.timeout();
    else if (roll < 0.02) t.timeout();
    else if (roll < 0.03) {
      if (t.offline.has(id)) t.reconnect(id);
      else t.drop(id);
    } else if (roll < 0.0315 && t.state.survivors.length > 1) t.leave(id);
    else if (roll < 0.15) {
      const input = parseInput(junk());
      const before = JSON.stringify(t.state);
      if (input && !t.act(id, input).ok) expect(JSON.stringify(t.state)).toBe(before);
    } else if (roll < 0.22) t.act(id, { type: "ready", ready: !survivor.ready || random() < 0.8 });
    else if (survivor.pending) {
      const { pending, items } = survivor;
      t.do(id, pending.type === "search" ? { type: "keep", item: pick(pending.options).id } : { type: "drop", item: pick(items).id });
    } else if (t.state.offers.some((o) => o.toId === id) && survivor.status === "standing") {
      t.do(id, { type: "answer", offer: t.state.offers.find((o) => o.toId === id)!.id, accept: random() < 0.7 });
    } else {
      const actions = t.view(id).actions;
      if (!actions) continue;
      const all = buttons(actions);
      if (verify && step % 7 === 0) checkButtons(t, id, all);
      const open = all.filter((b) => b.blocked === null);
      if (open.length === 0) t.act(id, { type: "ready", ready: true });
      else {
        // Mission buttons first: otherwise random players almost never finish the mission.
        const { input } = open.find((b) => b.input.type === "take" || b.input.type === "install") ?? pick(open);
        t.do(id, input.type === "give" ? { ...input, item: pick(t.survivor(id).items).id } : input);
      }
    }
    checkInvariants(t.state, known);
  }
  expect(t.state.phase, `seed ${seed} did not end`).toBe("final");
  return t.state;
}
