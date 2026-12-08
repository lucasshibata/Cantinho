import type { GameInfo } from "@party-games/protocol";
import { strings } from "./strings";

/**
 * Why the game cannot start yet (pt-BR), or null when it can.
 * The server stays the authority; this only explains the disabled button.
 */
export function startBlockReason(
  selectedGame: GameInfo | undefined,
  playerCount: number,
): string | null {
  if (!selectedGame) return strings.host.noGameSelected;
  if (playerCount < selectedGame.minPlayers) {
    return strings.host.needMorePlayers(
      selectedGame.minPlayers - playerCount,
      selectedGame.minPlayers,
    );
  }
  if (playerCount > selectedGame.maxPlayers)
    return strings.host.tooManyPlayers(selectedGame.maxPlayers);
  return null;
}
