import { AVATARS, PLAYER_COLORS, type Avatar, type PublicPlayer } from "@party-games/protocol";

export function isAvatar(value: unknown): value is Avatar {
  return typeof value === "string" && (AVATARS as readonly string[]).includes(value);
}

/** First palette color not in `used`, or null when every color is taken. */
export function pickColor(used: Iterable<string>): string | null {
  const taken = new Set(used);
  return PLAYER_COLORS.find((color) => !taken.has(color)) ?? null;
}

/**
 * The requested avatar when valid and free; otherwise the first free one.
 * Returns null only when every avatar is taken.
 */
export function pickAvatar(requested: unknown, used: Iterable<Avatar>): Avatar | null {
  const taken = new Set(used);
  if (isAvatar(requested) && !taken.has(requested)) return requested;
  return AVATARS.find((avatar) => !taken.has(avatar)) ?? null;
}

/** Id of the player who should be VIP: the earliest-joined one, preferring connected players. */
export function pickVipId(players: readonly PublicPlayer[]): string | null {
  const candidate = players.find((p) => p.connected) ?? players[0];
  return candidate?.id ?? null;
}

/** Case-insensitive name collision check. `exceptId` skips the player being renamed. */
export function isNameTaken(
  players: readonly PublicPlayer[],
  name: string,
  exceptId?: string,
): boolean {
  const wanted = name.toLocaleLowerCase();
  return players.some((p) => p.id !== exceptId && p.name.toLocaleLowerCase() === wanted);
}
