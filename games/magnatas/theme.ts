import type { Group, Property } from "./board";

/* Flat colors that go with the art (`art.ts`). */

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

export const PAPER = "#fdf6e3";
export const TABLE = "#14532d";
