import type { GameInfo } from "@party-games/protocol";
import { strings } from "./strings";

/**
 * Why the game cannot start yet (pt-BR), or null when it can.
 * The server stays the authority; this only explains the disabled button.
 */
export function startBlockReason(
  selectedGame: GameInfo | undefined,
  playerCount: number,
  /** Players that are not bots. Defaults to `playerCount` (no bots in the room). */
  humanCount: number = playerCount,
): string | null {
  if (!selectedGame) return strings.host.noGameSelected;
  if (selectedGame.supportsBots) {
    // Bots fill the missing seats (and extra bots from the lobby sit out), so only people count.
    if (humanCount < 1) return strings.host.needHuman;
    if (humanCount > selectedGame.maxPlayers)
      return strings.host.tooManyPlayers(selectedGame.maxPlayers);
    return null;
  }
  playerCount = humanCount;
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
