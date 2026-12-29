import type { ZombieKind } from "./constants";

/** A help for telling kinds apart; the silhouettes already differ. */
export const ZOMBIE_COLORS: Readonly<Record<ZombieKind, string>> = {
  walker: "#a3e635",
  sniffer: "#fbbf24",
  screamer: "#f0abfc",
  armored: "#cbd5e1",
  colossus: "#fb7185",
};
