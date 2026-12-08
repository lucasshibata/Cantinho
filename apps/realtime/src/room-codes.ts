import { generateRoomCode } from "@party-games/protocol";

const MAX_ATTEMPTS = 200;

/** Picks a code that is not in `taken`. Throws when the space is (practically) exhausted. */
export function generateUniqueRoomCode(
  taken: ReadonlySet<string>,
  random: () => number = Math.random,
): string {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const code = generateRoomCode(random);
    if (!taken.has(code)) return code;
  }
  throw new Error("Could not generate a unique room code");
}

/** Codes of live rooms in this process. */
const activeCodes = new Set<string>();

export function reserveRoomCode(random: () => number = Math.random): string {
  const code = generateUniqueRoomCode(activeCodes, random);
  activeCodes.add(code);
  return code;
}

export function releaseRoomCode(code: string): void {
  activeCodes.delete(code);
}

export function activeRoomCodeCount(): number {
  return activeCodes.size;
}
