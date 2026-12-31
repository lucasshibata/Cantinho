/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
/** Seeded players pressing valid and invalid buttons for whole matches, checking the rules after each. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import {
  CHARACTER_IDS,
  DIFFICULTY_IDS,
  INVENTORY_SLOTS,
  isMissionItem,
  MAX_ZOMBIES,
  PERK_IDS,
  ZOMBIE_CARDS,
  type ItemKind,
} from "./constants";
import { MAP_IDS, MAPS, MISSION_IDS, MISSIONS } from "./map";
import { applyInput, deadline, parseInput } from "./rules";
import { IDS, Table } from "./test-helpers";
import type { Actions, Input, Item, State } from "./types";

const allItems = (state: State): Item[] => [
  ...state.itemDeck,
  ...Object.values(state.floor).flatMap((items) => items ?? []),
  ...state.survivors.flatMap((s) => [
    ...s.items,
    ...(s.pending?.type === "search" ? s.pending.options : []),
  ]),
];

/** How many of each card exist, wherever they are: it never changes. */
const census = (state: State): string =>
  [...allItems(state).map((i) => i.kind), ...state.itemDiscard, ...state.traps.map((t) => t.kind)]
    .filter((kind: ItemKind) => !isMissionItem(kind))
    .sort()
    .join();

const ZOMBIE_PILE = Object.values(ZOMBIE_CARDS).reduce((sum, card) => sum + card.copies, 0);

function checkInvariants(state: State, known: string): void {
  const fail = (what: string) => {
    throw new Error(
      `${what} (round ${state.round}, ${state.phase}, ${JSON.stringify(state.log.slice(-4))})`,
    );
  };
  const items = allItems(state);
  if (new Set(items.map((i) => i.id)).size !== items.length) fail("duplicated item");
  if (census(state) !== known) fail("item cards lost or made up");
  const parts = items.filter((i) => isMissionItem(i.kind)).length;
  const made = state.mission === "sample" ? state.progress.samples.length : MISSIONS[state.mission].total;
  if (parts + state.progress.installed !== made) fail("mission item lost");
  const cards = [...state.zombieDeck, ...state.zombieDiscard];
  if (cards.length !== ZOMBIE_PILE || cards.includes("colossus"))
    fail(`${cards.length} zombie cards`);
  for (const s of state.survivors) {
    if (s.done && s.playerId === state.turn) fail("turn of who already played");
    if (!Number.isInteger(s.energy) || s.energy < 0) fail(`energy ${s.energy}`);
    if (s.health < 0 || s.health > s.maxHealth) fail(`health ${s.health}`);
    if ((s.status === "standing") !== s.health > 0) fail(`${s.status} with ${s.health}`);
    if (s.status === "dead" && (s.items.length > 0 || s.pending)) fail("dead with things");
    if (s.items.length > INVENTORY_SLOTS !== (s.pending?.type === "overflow"))
      fail(`${s.items.length} items`);
    if (state.controls[s.playerId] !== undefined && state.absent[s.playerId] === undefined)
      fail("somebody plays for who is here");
    if (s.pending && s.status !== "standing") fail("pending of who can't choose");
    if (!state.layout.places.includes(s.place)) fail("nowhere");
  }
  if (state.zombies.length > MAX_ZOMBIES + 1) fail(`${state.zombies.length} zombies`);
  if (new Set(state.traps.map((t) => t.place)).size !== state.traps.length) fail("two traps in a place");
  if (state.traps.some((t) => t.left === 0 || t.sprung)) fail("used trap on the map");
  if (state.zombies.some((z) => z.health <= 0)) fail("dead zombie walking");
  if (state.doors.some((d) => d.hp < 0 || (d.state === "destroyed") !== (d.hp === 0))) fail("door");
  if (new Set(state.offers.map((o) => o.fromId)).size !== state.offers.length) fail("two offers");
  if (state.phase === "survivors" && !state.survivors.some((s) => s.status === "standing"))
    fail("nobody standing");
  if ((state.phase === "survivors") !== (state.turn !== null)) fail(`turn ${state.turn}`);
  if ((state.phase === "survivors" || state.phase === "setup") !== (state.endsAt === null))
    fail("clock");
  if (state.determination?.waiting.length === 0) fail("waiting for nobody");
  if (state.phase === "final" && state.result === null) fail("no result");
}

interface Button {
  input: Input;
  blocked: string | null;
}

/** Every input the buttons of the phone can send. */
function buttons(actions: Actions): Button[] {
  return [
    ...actions.moves.map((o) => ({
      input: { type: "move", to: o.to } as Input,
      blocked: o.blocked,
    })),
    ...actions.doors.map((o) => ({
      input: { type: o.what, door: o.door } as Input,
      blocked: o.blocked,
    })),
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
      return (inputs.length > 0 ? inputs : [{ type: "use" as const, item: o.item }]).map(
        (input) => ({
          input,
          blocked: o.blocked,
        }),
      );
    }),
    ...actions.give.to.map((to) => ({
      input: { type: "give", item: -1, toId: to.playerId } as Input,
      blocked: actions.give.blocked ?? to.blocked,
    })),
    ...actions.pickups.map((o) => ({
      input: { type: "pickup", item: o.item } as Input,
      blocked: o.blocked,
    })),
    ...actions.revives.map((o) => ({
      input: { type: "revive", targetId: o.targetId } as Input,
      blocked: o.blocked,
    })),
    ...(actions.decoy?.places ?? []).map((place) => ({
      input: { type: "decoy", place } as Input,
      blocked: actions.decoy?.blocked ?? null,
    })),
    ...actions.mission.map((o) => ({
      input: { type: o.what, item: o.item } as Input,
      blocked: o.blocked,
    })),
    ...(actions.research ? [{ input: { type: "research" } as Input, blocked: actions.research.blocked }] : []),
    ...(actions.depart ? [{ input: { type: "depart" } as Input, blocked: actions.depart.blocked }] : []),
  ];
}

function checkButtons(t: Table, id: string, all: Button[]): void {
  const items = t.survivor(t.view(id).actingAs).items;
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
  const map = pick(MAP_IDS);
  const t = new Table(count, seed, MISSION_IDS[seed % 3], map);
  const PLACE_IDS = MAPS[map].layout.places;
  t.do("a", { type: "difficulty", difficulty: pick(DIFFICULTY_IDS) });
  t.state.picks.forEach((p, i) => (p.character = CHARACTER_IDS[i] ?? null));
  t.do("a", { type: "setup_step", step: "characters" }).do("a", { type: "start" });
  while (t.state.phase === "order") t.timeout();
  // Longer lives for some seeds, so that late rounds and the colossus happen.
  if (seed % 2 === 0) for (const s of t.state.survivors) s.health = s.maxHealth = 40;
  // Nobody starts with items: some do here, so that every item is played with.
  if (seed % 2 === 1) t.kitted();
  // Some matches start with a part in hand, on the way to the transmission.
  if (seed % 4 === 0) {
    const { items, objective } = MISSIONS[t.state.mission];
    for (const [i, { place }] of items.entries()) {
      const s = t.state.survivors[i % t.state.survivors.length]!;
      s.items.push(...t.state.floor[place]!.splice(0));
      s.place = objective;
    }
  }
  const known = census(t.state);

  const junk = (): unknown => {
    const item = pick(allItems(t.state))?.id ?? 0;
    const playerId = pick(IDS);
    return pick<unknown>([
      { type: "move", to: pick(PLACE_IDS) },
      { type: pick(["open", "close", "reinforce"]), door: pick(t.state.doors).id },
      { type: pick(["drop", "pickup", "take", "install", "keep"]), item },
      {
        type: "attack",
        item,
        place: pick(PLACE_IDS),
        target: Math.floor(random() * t.state.nextId),
      },
      { type: "use", item, targetId: playerId, weapon: item, place: pick(PLACE_IDS) },
      { type: "give", item, toId: playerId },
      { type: "answer", offer: Math.floor(random() * t.state.nextId), accept: random() < 0.5 },
      { type: "decoy", place: pick(PLACE_IDS) },
      { type: "revive", targetId: playerId },
      { type: "character", character: "iris" },
      { type: "start" },
      { type: "map", map: "cross" },
      { type: "menu", menu: "map" },
      { type: "setup_step", step: "match" },
      { type: pick(["research", "depart", "peek"]) },
      { type: "watch", place: pick(PLACE_IDS) },
      { type: "perk", perk: "dice" },
      { type: "takeover", targetId: playerId, accept: random() < 0.7 },
    ]);
  };

  let step = 0;
  for (; t.state.phase !== "final" && step < 6_000; step++) {
    const roll = random();
    // Mostly who has the turn; now and then anybody, for the refusals and the answers.
    const current = t.state.survivors.find((s) => s.playerId === t.state.turn);
    const survivor = random() < 0.8 && current ? current : pick(t.state.survivors);
    const id = survivor?.playerId;
    if (t.state.phase === "horde" || !id) t.timeout();
    else if (t.state.determination && roll > 0.02) {
      const by = t.state.survivors.find((s) => t.view(s.playerId).perkFor !== null && !t.offline.has(s.playerId));
      if (by) t.do(by.playerId, { type: "perk", perk: pick(PERK_IDS) });
      else t.timeout();
    } else if (roll < 0.02 && deadline(t.state, t.time) !== null) t.timeout();
    else if (roll < 0.03) {
      if (t.offline.has(id)) t.reconnect(id);
      else t.drop(id);
    } else if (roll < 0.1 && t.view(id).takeovers.length > 0) {
      t.act(id, { type: "takeover", targetId: pick(t.view(id).takeovers), accept: random() < 0.8 });
    } else if (roll < 0.0315 && t.state.survivors.length > 1) t.leave(id);
    else if (roll < 0.15) {
      const input = parseInput(junk());
      const before = JSON.stringify(t.state);
      if (input && !t.act(id, input).ok) expect(JSON.stringify(t.state)).toBe(before);
    } else if (roll < 0.22) t.act(id, { type: "end_turn" });
    else if (survivor.pending) {
      const { pending, items } = survivor;
      t.do(
        id,
        pending.type === "search"
          ? { type: "keep", item: pick(pending.options).id }
          : { type: "drop", item: pick(items).id },
      );
    } else if (t.state.offers.some((o) => o.toId === id) && survivor.status === "standing") {
      t.do(id, {
        type: "answer",
        offer: t.state.offers.find((o) => o.toId === id)!.id,
        accept: random() < 0.7,
      });
    } else if (t.state.offers.some((o) => o.fromId === id) && random() < 0.1) {
      t.do(id, {
        type: "answer",
        offer: t.state.offers.find((o) => o.fromId === id)!.id,
        accept: false,
      });
    } else {
      const actions = t.view(id).actions;
      if (!actions) continue;
      const all = buttons(actions);
      if (verify && step % 7 === 0) checkButtons(t, id, all);
      const open = all.filter((b) => b.blocked === null);
      if (open.length === 0) t.act(id, { type: "end_turn" });
      else {
        // Mission buttons first: otherwise random players almost never finish the mission.
        const { input } =
          open.find((b) => ["take", "install", "research", "depart"].includes(b.input.type)) ?? pick(open);
        // Maybe playing for somebody else: the turn is already of who acts.
        const { items } = t.survivor(t.view(id).actingAs);
        expect(t.act(id, input.type === "give" ? { ...input, item: pick(items).id } : input)).toEqual({ ok: true });
      }
    }
    checkInvariants(t.state, known);
  }
  expect(t.state.phase, `seed ${seed} did not end`).toBe("final");
  return t.state;
}
