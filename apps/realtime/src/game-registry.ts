import type { AnyGame } from "@party-games/game-sdk";
import elementalCards from "@party-games/game-elemental-cards/server";
import mostLikely from "@party-games/game-most-likely/server";
import symbolMatch from "@party-games/game-symbol-match/server";

/** Every game available in lobbies. Add new games here. */
export const games: AnyGame[] = [elementalCards, mostLikely, symbolMatch];
