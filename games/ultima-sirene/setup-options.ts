import { DIFFICULTIES, DIFFICULTY_IDS, type Difficulty } from "./constants";
import { MAP_IDS, MAPS, MISSION_IDS, MISSIONS, type MapId, type MissionId } from "./map";
import type { HostView, Input, SetupMenu } from "./types";

/** One line of an open list, the same on the TV and on the phone. */
export type SetupOption = {
  name: string;
  /** What it changes; the maps are told by their shape. */
  text: string | null;
  chosen: boolean;
  input: Input;
} & (
  | { menu: "mission"; id: MissionId }
  | { menu: "map"; id: MapId }
  | { menu: "difficulty"; id: Difficulty }
);

type Chosen = Pick<HostView, "mission" | "map" | "difficulty">;

export const MENU_LABEL: Readonly<Record<SetupMenu, string>> = {
  mission: "Missão",
  map: "Mapa",
  difficulty: "Dificuldade",
};

/** For "está escolhendo ..." */
export const MENU_ARTICLE: Readonly<Record<SetupMenu, string>> = {
  mission: "a missão",
  map: "o mapa",
  difficulty: "a dificuldade",
};

export const chosenName = (view: Chosen, menu: SetupMenu): string =>
  menu === "mission"
    ? MISSIONS[view.mission].name
    : menu === "map"
      ? MAPS[view.map].name
      : DIFFICULTIES[view.difficulty].name;

export function setupOptions(view: Chosen, menu: SetupMenu): SetupOption[] {
  switch (menu) {
    case "mission":
      return MISSION_IDS.map((id) => ({
        menu,
        id,
        name: MISSIONS[id].name,
        text: MISSIONS[id].goal,
        chosen: view.mission === id,
        input: { type: "mission", mission: id },
      }));
    case "map":
      return MAP_IDS.map((id) => ({
        menu,
        id,
        name: MAPS[id].name,
        text: null,
        chosen: view.map === id,
        input: { type: "map", map: id },
      }));
    case "difficulty":
      return DIFFICULTY_IDS.map((id) => ({
        menu,
        id,
        name: DIFFICULTIES[id].name,
        text: DIFFICULTIES[id].text,
        chosen: view.difficulty === id,
        input: { type: "difficulty", difficulty: id },
      }));
  }
}
