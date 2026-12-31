import type { Team } from "./types";

/** Blue against orange (safe for color blindness); the label always goes with the color. */
export const TEAM_THEME: Record<Team, { fill: string; soft: string }> = {
  0: { fill: "#2563eb", soft: "#93c5fd" },
  1: { fill: "#d9620a", soft: "#fdba74" },
};
