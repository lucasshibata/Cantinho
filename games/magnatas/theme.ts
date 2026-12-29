import type { IconName } from "@party-games/ui";
import { pipSkin } from "@party-games/dice";
import type { Group, Property, Space } from "./board";

/* Placeholder look, all in code, until the art exists. Flat colors only. */

export const GROUP_COLOR: Readonly<Record<Group, string>> = {
  brown: "#8b5a2b",
  cyan: "#38bdf8",
  pink: "#ec4899",
  orange: "#f97316",
  red: "#dc2626",
  yellow: "#facc15",
  green: "#16a34a",
  blue: "#2563eb",
};

export const GROUP_NAME: Readonly<Record<Group, string>> = {
  brown: "Marrom",
  cyan: "Ciano",
  pink: "Rosa",
  orange: "Laranja",
  red: "Vermelho",
  yellow: "Amarelo",
  green: "Verde",
  blue: "Azul",
};

const TERMINAL_COLOR = "#334155";
const UTILITY_COLOR = "#7c3aed";

export function propertyColor(property: Property): string {
  if (property.kind === "lot") return GROUP_COLOR[property.group];
  return property.kind === "terminal" ? TERMINAL_COLOR : UTILITY_COLOR;
}

export function propertyGroupName(property: Property): string {
  if (property.kind === "lot") return GROUP_NAME[property.group];
  return property.kind === "terminal" ? "Terminais" : "Serviços";
}

/** Null for lots (they show their color). */
export function spaceIcon(space: Space): IconName | null {
  switch (space.kind) {
    case "lot":
      return null;
    case "start":
      return "flag";
    case "jail":
      return "lock";
    case "arrest":
      return "alert";
    case "parking":
      return "smile";
    case "terminal":
      return "signal";
    case "utility":
      return space.id === 12 ? "zap" : "water";
    case "tax":
      return "coins";
    case "card":
      return space.deck === "manchete" ? "scroll" : "cards";
  }
}

export const PAPER = "#fdf6e3";
export const TABLE = "#14532d";
export const DICE_SKIN = pipSkin({ fill: "#fffaf0", ink: "#1f2937" });
