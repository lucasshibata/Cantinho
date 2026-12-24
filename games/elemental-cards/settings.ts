/** Match settings, chosen by the TV or the VIP before the first card. */

export type Mode = "duel" | "tournament";

export const BEST_OF_OPTIONS = [3, 5, 7] as const;
export const CHOOSE_SECONDS_OPTIONS = [10, 25, 45] as const;
export const HAND_SIZE_OPTIONS = [3, 5] as const;

export interface Settings {
  mode: Mode;
  /** Most rounds of a fight: whoever wins more than half first takes it. */
  bestOf: (typeof BEST_OF_OPTIONS)[number];
  chooseSeconds: (typeof CHOOSE_SECONDS_OPTIONS)[number];
  handSize: (typeof HAND_SIZE_OPTIONS)[number];
  /** Everybody sees the elements (never the numbers) of both hands. */
  openElements: boolean;
  /** Tournament: the final has `FINAL_EXTRA_ROUNDS` more rounds. */
  bigFinal: boolean;
  /** Tournament: whoever is not fighting guesses the winner. */
  guesses: boolean;
  /** Duel: who fights (0 to 2 ids; the empty seats are drawn). */
  duelIds: string[];
}

export const FINAL_EXTRA_ROUNDS = 2;
export const MIN_TOURNAMENT_PLAYERS = 3;

export const DEFAULT_SETTINGS: Settings = {
  mode: "duel",
  bestOf: 5,
  chooseSeconds: 25,
  handSize: 5,
  openElements: false,
  bigFinal: true,
  guesses: true,
  duelIds: [],
};

/** Round wins needed to take a fight. */
export const winsNeeded = (bestOf: number): number => Math.ceil(bestOf / 2);

function isDuelIds(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 2 &&
    value.every((id) => typeof id === "string" && id.length > 0 && id.length <= 64) &&
    new Set(value).size === value.length
  );
}

const oneOf =
  (options: readonly unknown[]) =>
  (value: unknown): boolean =>
    options.includes(value);
const isBoolean = (value: unknown): boolean => typeof value === "boolean";

const CHECKS: Record<keyof Settings, (value: unknown) => boolean> = {
  mode: oneOf(["duel", "tournament"]),
  bestOf: oneOf(BEST_OF_OPTIONS),
  chooseSeconds: oneOf(CHOOSE_SECONDS_OPTIONS),
  handSize: oneOf(HAND_SIZE_OPTIONS),
  openElements: isBoolean,
  bigFinal: isBoolean,
  guesses: isBoolean,
  duelIds: isDuelIds,
};

/** Validates an untrusted change; null when any key or value is not a real setting. */
export function parseSettingsPatch(value: unknown): Partial<Settings> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  const valid = entries.every(
    ([key, v]) => Object.hasOwn(CHECKS, key) && CHECKS[key as keyof Settings](v),
  );
  return valid && entries.length > 0 ? (Object.fromEntries(entries) as Partial<Settings>) : null;
}
