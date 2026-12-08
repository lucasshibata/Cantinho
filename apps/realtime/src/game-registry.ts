import type { AnyGame } from "@party-games/game-sdk";
import buzzer from "@party-games/game-buzzer/server";
import mostLikely from "@party-games/game-most-likely/server";

/** Every game available in lobbies. Add new games here. */
export const games: AnyGame[] = [buzzer, mostLikely];
