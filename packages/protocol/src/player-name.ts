import { MAX_PLAYER_NAME_LENGTH, MIN_PLAYER_NAME_LENGTH } from "./constants";

/** Trims and collapses whitespace. Returns null when the result is not a valid name. */
export function sanitizePlayerName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  // Count user-perceived characters roughly (code points), so emoji count as one.
  const length = [...name].length;
  if (length < MIN_PLAYER_NAME_LENGTH || length > MAX_PLAYER_NAME_LENGTH) return null;
  return name;
}
