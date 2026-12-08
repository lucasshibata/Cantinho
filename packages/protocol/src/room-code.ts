import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from "./constants";

/** Normalizes user input (lowercase, spaces) into a room code candidate. */
export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/** True when `code` is exactly 4 letters from the allowed alphabet. */
export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false;
  for (const char of code) {
    if (!ROOM_CODE_ALPHABET.includes(char)) return false;
  }
  return true;
}

/**
 * Generates a random room code. `random` must return a float in [0, 1).
 * Uniqueness is the server's responsibility (retry on collision).
 */
export function generateRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const index = Math.floor(random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[index];
  }
  return code;
}
