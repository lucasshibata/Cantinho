import type { ZombieKind } from "./constants";

/** Badge of each danger, from 1 to 4 (`DANGERS`). */
export const DANGER_CLASS = ["bg-sky-700", "bg-amber-500 text-ink", "bg-orange-700", "bg-rose-700"] as const;

/** A help for telling kinds apart; the silhouettes already differ. */
export const ZOMBIE_COLORS: Readonly<Record<ZombieKind, string>> = {
  walker: "#a3e635",
  sniffer: "#fbbf24",
  screamer: "#f0abfc",
  armored: "#cbd5e1",
  colossus: "#fb7185",
};
