import type { AnyGame } from "@party-games/game-sdk";
import caleidoscopio from "@party-games/game-caleidoscopio/server";
import dungeonBrawl from "@party-games/game-dungeon-brawl/server";
import dobradinha from "@party-games/game-dobradinha/server";
import bingo from "@party-games/game-bingo/server";
import tijolinhos from "@party-games/game-tijolinhos/server";
import elementalCards from "@party-games/game-elemental-cards/server";
import lastOne from "@party-games/game-last-one/server";
import andarilhos from "@party-games/game-andarilhos/server";
import portoSino from "@party-games/game-porto-sino/server";
import magnatas from "@party-games/game-magnatas/server";
import mostLikely from "@party-games/game-most-likely/server";
import poker from "@party-games/game-poker/server";
import reiDasLendas from "@party-games/game-rei-das-lendas/server";
import rotaEstelar from "@party-games/game-rota-estelar/server";
import symbolMatch from "@party-games/game-symbol-match/server";
import trivia from "@party-games/game-trivia/server";
import truco from "@party-games/game-truco/server";
import ultimaSirene from "@party-games/game-ultima-sirene/server";
import ventania from "@party-games/game-ventania/server";

/*
 * On standby (motion games): code kept, not offered in lobbies. To bring them back, import
 * "@party-games/game-table-tennis/server" and "@party-games/game-bowling/server", add both to
 * `games` and rename "test:standby" to "test" in their package.json.
 */

/** Every game available in lobbies. Add new games here. */
export const games: AnyGame[] = [elementalCards, mostLikely, symbolMatch, dungeonBrawl, dobradinha, caleidoscopio, reiDasLendas, bingo, tijolinhos, trivia, ventania, lastOne, rotaEstelar, magnatas, ultimaSirene, truco, poker, portoSino, andarilhos];
