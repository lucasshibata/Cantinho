import type { Position } from "./board";

export interface PlanetTheme {
  /** Name of the ship model, so the color is never the only difference. */
  ship: string;
  main: string;
  light: string;
  dark: string;
}

export const THEME: Readonly<Record<Position, PlanetTheme>> = {
  0: { ship: "Foguete", main: "#f0524f", light: "#ffa08c", dark: "#8f2036" },
  1: { ship: "Disco", main: "#2f9df4", light: "#9adcff", dark: "#174a96" },
  2: { ship: "Caça", main: "#4fbf4a", light: "#b4f08a", dark: "#1d6b3c" },
  3: { ship: "Cápsula", main: "#a566f0", light: "#dcb8ff", dark: "#54289c" },
};
