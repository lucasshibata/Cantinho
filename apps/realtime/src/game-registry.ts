import type { AnyGame } from "@party-games/game-sdk";
import bowling from "@party-games/game-bowling/server";
import caleidoscopio from "@party-games/game-caleidoscopio/server";
import dungeonBrawl from "@party-games/game-dungeon-brawl/server";
import dobradinha from "@party-games/game-dobradinha/server";
import bingo from "@party-games/game-bingo/server";
import tijolinhos from "@party-games/game-tijolinhos/server";
import elementalCards from "@party-games/game-elemental-cards/server";
import mostLikely from "@party-games/game-most-likely/server";
import reiDasLendas from "@party-games/game-rei-das-lendas/server";
import symbolMatch from "@party-games/game-symbol-match/server";
import tableTennis from "@party-games/game-table-tennis/server";
import trivia from "@party-games/game-trivia/server";
import ventania from "@party-games/game-ventania/server";

/** Every game available in lobbies. Add new games here. */
export const games: AnyGame[] = [elementalCards, mostLikely, symbolMatch, tableTennis, bowling, dungeonBrawl, dobradinha, caleidoscopio, reiDasLendas, bingo, tijolinhos, trivia, ventania];
