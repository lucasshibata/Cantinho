/** What the phone may offer, with why not. Every reason comes from `actions.ts`. */
import {
  attackError,
  attackPlaces,
  canConclude,
  decoyError,
  decoyPlaces,
  departError,
  doorError,
  giveError,
  healTargets,
  installError,
  isUsable,
  leftBehind,
  moveCost,
  moveError,
  openNoise,
  pickupError,
  presenceError,
  receiverError,
  reloadable,
  researchError,
  reviveCost,
  reviveError,
  searchCost,
  searchError,
  searchNoise,
  shoutError,
  takeError,
  throwPlaces,
  useCost,
  useError,
  weaponsOf,
  type DoorAction,
} from "./actions";
import { diceOf, weakestFirst } from "./combat";
import {
  ABILITY,
  ACTION_COST,
  ACTION_NOISE,
  ALARM,
  isMissionItem,
  isWeapon,
  MOLOTOV,
  WEAPONS,
  type ActionKind,
} from "./constants";
import { MISSIONS, neighbors, sideOf } from "./map";
import type { Actions, Option, State, Survivor } from "./types";
import { muffled, standingAt, zombiesAt, type Ctx } from "./world";

const option = (action: ActionKind, noise: number, blocked: string | null, energy = ACTION_COST[action]): Option => ({
  action,
  energy,
  noise,
  blocked,
});

function doorOptions(state: State, s: Survivor): Actions["doors"] {
  return state.doors
    .filter((d) => d.a === s.place || d.b === s.place)
    .flatMap((door) => {
      const moves: DoorAction[] =
        door.state === "closed"
          ? ["open", "reinforce"]
          : door.state === "reinforced"
            ? ["open"]
            : door.state === "open"
              ? ["close"]
              : [];
      return moves.map((what) => {
        const noise = what === "open" ? openNoise(state, s) : what === "reinforce" ? muffled(state, ACTION_NOISE.reinforce) : 0;
        return {
          ...option(what, noise, doorError(state, s, door.id, what)),
          door: door.id,
          to: door.a === s.place ? door.b : door.a,
          what,
        };
      });
    });
}

function attackOptions(state: State, s: Survivor): Actions["attacks"] {
  return weaponsOf(s).flatMap((item) => {
    if (!isWeapon(item.kind)) return [];
    const spec = WEAPONS[item.kind];
    const targets = attackPlaces(state, s, item).map((place) => ({
      place,
      zombies: weakestFirst(zombiesAt(state, place)),
      atRisk: spec.range > 0 ? standingAt(state, place).filter((o) => o !== s).map((o) => o.playerId) : [],
    }));
    return [
      {
        ...option("attack", muffled(state, spec.noise), attackError(state, s, item.id)),
        item: item.id,
        dice: diceOf(s, item.kind),
        hits: spec.hits,
        damage: spec.damage,
        targets,
      },
    ];
  });
}

function useOptions(state: State, s: Survivor): Actions["uses"] {
  return s.items
    .filter((i) => isUsable(i.kind))
    .map((item) => {
      const noise = item.kind === "molotov" ? MOLOTOV.noise : item.kind === "alarm" ? ALARM.noise : 0;
      return {
        ...option("use", muffled(state, noise), useError(state, s, item.id), useCost(item.kind)),
        item: item.id,
        healTargets: item.kind === "bandage" || item.kind === "medkit" ? healTargets(state, s) : [],
        weapons: reloadable(s, item.kind),
        places: throwPlaces(state, s, item.kind).map((place) => ({
          place,
          atRisk: item.kind === "molotov" ? standingAt(state, place).map((o) => o.playerId) : [],
        })),
      };
    });
}

/** Null unless it is the turn of the survivor. */
export function buildActions(state: State, ctx: Ctx, s: Survivor): Actions | null {
  if (presenceError(state, s) || state.turn !== s.playerId) return null;
  const floor = state.floor[s.place] ?? [];
  const mission = MISSIONS[state.mission];
  return {
    moves: neighbors(state.layout, s.place).map((to) => ({
      ...option("move", 0, moveError(state, s, to), moveCost(state, s)),
      to,
      side: sideOf(state.layout, s.place, to),
    })),
    doors: doorOptions(state, s),
    search: option("search", searchNoise(state, s), searchError(state, s), searchCost(state)),
    attacks: attackOptions(state, s),
    uses: useOptions(state, s),
    give: {
      ...option("give", 0, giveError(state, s)),
      to: standingAt(state, s.place)
        .filter((o) => o !== s)
        .map((o) => ({ playerId: o.playerId, blocked: receiverError(state, ctx, s, o.playerId) })),
    },
    pickups: floor
      .filter((i) => !isMissionItem(i.kind))
      .map((i) => ({ ...option("pickup", 0, pickupError(state, s, i.id)), item: i.id })),
    revives: state.survivors
      .filter((o) => o.status === "down" && o.place === s.place)
      .map((o) => ({
        ...option("revive", 0, reviveError(state, s, o.playerId), reviveCost(s)),
        targetId: o.playerId,
      })),
    shout: option("shout", muffled(state, ACTION_NOISE.shout), shoutError(state, s)),
    decoy:
      s.character === "caique"
        ? { ...option("decoy", muffled(state, ABILITY.decoy.noise), decoyError(state, s)), places: decoyPlaces(state, s) }
        : null,
    mission: [
      ...floor
        .filter((i) => isMissionItem(i.kind))
        .map((i) => ({ ...option("mission", 0, takeError(state, s, i.id)), what: "take" as const, item: i.id })),
      ...s.items
        .filter((i) => isMissionItem(i.kind) && s.place === mission.objective)
        .map((i) => ({ ...option("mission", muffled(state, mission.deliverNoise), installError(state, s, i.id)), what: "install" as const, item: i.id })),
    ],
    research:
      state.mission === "sample" && canConclude(state, s) && !state.progress.escape
        ? option("research", muffled(state, ACTION_NOISE.research), researchError(state, s))
        : null,
    depart:
      state.mission === "bus" && canConclude(state, s)
        ? { ...option("mission", 0, departError(state, s)), left: leftBehind(state, s) }
        : null,
  };
}
