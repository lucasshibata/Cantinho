/**
 * Choosing the creatures before turn 1 (pure). Everybody picks at the same time and the first
 * input to reach the server keeps the creature: it is locked for the others and cannot be undone.
 *
 * Stages: `ready` (the creatures are shown, nobody can pick yet, so slow phones start together)
 * -> `open` -> `done` (all picked, or the time ran out and the others got a random free one).
 *
 * `Monster.monsterIndex` is dealt at random when the match is created and never repeats. A pick
 * swaps with whoever still holds that creature unpicked, so the draw of the late ones is free.
 */
import { MONSTER_NAMES, PICK_DONE_MS, PICK_MS, PICK_READY_MS } from "./constants";
import type { GameEvent, PickStage, State } from "./types";

const STAGE_MS: Record<PickStage, number> = {
  ready: PICK_READY_MS,
  open: PICK_MS,
  done: PICK_DONE_MS,
};

export function setStage(state: State, stage: PickStage, now: number): void {
  if (!state.pick) return;
  state.pick.stage = stage;
  state.pick.endsAt = now + STAGE_MS[stage];
}

/** Seats still in the match that have not picked. */
export function unpickedIds(state: State): string[] {
  const picked = state.pick?.pickedIds ?? [];
  return state.seatIds.filter(
    (id) => state.monsters[id]?.removed === false && !picked.includes(id),
  );
}

/** Who already picked creature `monster`, or null when it is free. */
export function pickedBy(state: State, monster: number): string | null {
  return state.pick?.pickedIds.find((id) => state.monsters[id]?.monsterIndex === monster) ?? null;
}

/** Gives `monster` to the player; a pt-BR reason when it is refused. */
export function pickCreature(
  state: State,
  playerId: string,
  monster: number,
  now: number,
  events: GameEvent[],
): string | null {
  const pick = state.pick;
  const me = state.monsters[playerId];
  if (state.phase !== "picking" || !pick || !me || pick.stage === "done")
    return "A escolha das lendas já acabou";
  if (pick.stage === "ready") return "Calma, a escolha ainda não começou";
  if (pick.pickedIds.includes(playerId)) return "Você já escolheu sua lenda";
  if (pickedBy(state, monster) !== null)
    return `${MONSTER_NAMES[monster] ?? "Essa lenda"} já foi escolhida! Pegue outra`;
  const holder = Object.values(state.monsters).find((m) => m.monsterIndex === monster);
  if (holder) holder.monsterIndex = me.monsterIndex;
  me.monsterIndex = monster;
  pick.pickedIds.push(playerId);
  events.push({ type: "picked", playerId, monsterIndex: monster });
  if (unpickedIds(state).length === 0) setStage(state, "done", now);
  return null;
}

/** Time is up: who did not pick keeps the creature dealt at random. */
export function drawTheRest(state: State, now: number): void {
  const pick = state.pick;
  if (!pick) return;
  pick.drawnIds = unpickedIds(state);
  pick.pickedIds.push(...pick.drawnIds);
  setStage(state, "done", now);
}
