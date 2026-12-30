/** The event of each round: one card, from the second round on. What lasts is asked with `hasEvent`. */
import { CAR_ALARM_NOISE, FIRST_EVENT_ROUND, type EventId } from "./constants";
import { buildingsOf, type PlaceId } from "./map";
import type { State } from "./types";
import { addNoise, log, nextEvent, pickOne, putOnFloor, standing, takeOfKind, type Ctx } from "./world";

/** What the card draws on the map, if anything. */
function drawPlace(state: State, ctx: Ctx, event: EventId): PlaceId | null {
  switch (event) {
    case "car_alarm":
      return pickOne(ctx, state.layout.cars);
    case "box":
      return pickOne(ctx, buildingsOf(state.layout));
    case "roadblock":
    case "cry":
      return pickOne(ctx, state.entrances);
    default:
      return null;
  }
}

/** What happens once, when the card is turned. */
function applyNow(state: State, event: EventId, place: PlaceId | null): void {
  switch (event) {
    case "car_alarm":
      if (place) addNoise(state, place, CAR_ALARM_NOISE);
      return;
    case "box":
      if (place) putOnFloor(state, place, ...(["bandage", "ammo"] as const).flatMap((kind) => takeOfKind(state, kind) ?? []));
      return;
    case "adrenaline":
      for (const s of standing(state)) s.energy++;
      return;
    case "breath":
      for (const s of standing(state)) s.health = Math.min(s.maxHealth, s.health + 1);
      return;
    case "hinges":
      for (const door of state.doors) {
        if (door.state !== "closed") continue;
        door.hp--;
        if (door.hp <= 0) Object.assign(door, { hp: 0, state: "destroyed" });
      }
      return;
    default:
      return;
  }
}

export function drawEvent(state: State, ctx: Ctx): void {
  state.event = null;
  if (state.round < FIRST_EVENT_ROUND || nextEvent(state, ctx) === undefined) return;
  const event = state.eventDeck.shift();
  if (!event) return;
  state.eventDiscard.push(event);
  const place = drawPlace(state, ctx, event);
  state.event = { id: event, place };
  log(state, { type: "event", event, place });
  applyNow(state, event, place);
}
