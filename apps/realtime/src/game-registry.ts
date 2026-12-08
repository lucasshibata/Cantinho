import type { AnyGame } from "@party-games/game-sdk";
import balloonPump from "@party-games/game-balloon-pump/server";
import elementalCards from "@party-games/game-elemental-cards/server";
import mostLikely from "@party-games/game-most-likely/server";
import symbolMatch from "@party-games/game-symbol-match/server";

/** Every game available in lobbies. Add new games here. */
export const games: AnyGame[] = [elementalCards, mostLikely, symbolMatch, balloonPump];
