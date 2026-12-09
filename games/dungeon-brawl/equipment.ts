import { getCard } from "./cards";
import type { AbilityId, ItemCard, PlayerState, Requirement } from "./types";

export function itemOf(id: string): ItemCard | null {
  const card = getCard(id);
  return card.kind === "item" ? card : null;
}

export function abilitiesOf(player: PlayerState): AbilityId[] {
  const result: AbilityId[] = [];
  for (const id of [player.classId, player.raceId]) {
    if (!id) continue;
    const card = getCard(id);
    if (card.kind === "class" || card.kind === "race") result.push(...card.abilities);
  }
  return result;
}

export function hasAbility(player: PlayerState, ability: AbilityId): boolean {
  return abilitiesOf(player).includes(ability);
}

export function meetsRequirement(player: PlayerState, req: Requirement): boolean {
  if ("classId" in req) return player.classId === req.classId;
  return player.raceId === req.raceId;
}

function handsUsed(item: ItemCard): number {
  return item.slot === "hands" ? (item.hands ?? 1) : 0;
}

export function bigLimit(player: PlayerState): number {
  return hasAbility(player, "extra_big_item") ? 2 : 1;
}

export function canUseItem(player: PlayerState, item: ItemCard): boolean {
  return !item.restriction || meetsRequirement(player, item.restriction);
}

/** Equipped item ids that must go back to the hand for `item` to be equipped. */
export function equipConflicts(player: PlayerState, item: ItemCard): string[] {
  let remaining = player.equipped.filter((id) => itemOf(id) !== null);
  const returned: string[] = [];
  const remove = (id: string): void => {
    remaining = remaining.filter((other) => other !== id);
    returned.push(id);
  };
  const slotOf = (id: string): ItemCard => itemOf(id) as ItemCard;
  if (item.slot !== "hands") {
    for (const id of remaining.filter((other) => slotOf(other).slot === item.slot)) remove(id);
  } else {
    const used = (): number => remaining.reduce((sum, id) => sum + handsUsed(slotOf(id)), 0);
    while (used() + handsUsed(item) > 2) {
      const first = remaining.find((id) => slotOf(id).slot === "hands");
      if (!first) break;
      remove(first);
    }
  }
  if (item.big) {
    for (;;) {
      const bigs = remaining.filter((id) => slotOf(id).big);
      if (bigs.length + 1 <= bigLimit(player) || bigs[0] === undefined) break;
      remove(bigs[0]);
    }
  }
  return returned;
}

/** Moves equipped items that are no longer allowed (class/race lost) back to the hand. */
export function enforceEquipment(player: PlayerState): string[] {
  const returned: string[] = [];
  for (const id of [...player.equipped]) {
    const item = itemOf(id);
    if (item && !canUseItem(player, item)) returned.push(id);
  }
  const keep = player.equipped.filter((id) => !returned.includes(id));
  let bigs = keep.filter((id) => itemOf(id)?.big);
  while (bigs.length > bigLimit(player)) {
    const last = bigs[bigs.length - 1] as string;
    returned.push(last);
    bigs = bigs.slice(0, -1);
  }
  player.equipped = player.equipped.filter((id) => !returned.includes(id));
  player.hand.push(...returned);
  return returned;
}
