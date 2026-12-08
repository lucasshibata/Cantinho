import { isValidRoomCode, normalizeRoomCode } from "@party-games/protocol";

export type CodeParse = { ok: true; code: string } | { ok: false };

/** Normalizes what the user typed and validates it as a room code. */
export function parseRoomCodeInput(raw: string): CodeParse {
  const code = normalizeRoomCode(raw);
  return isValidRoomCode(code) ? { ok: true, code } : { ok: false };
}
