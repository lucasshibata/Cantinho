import type { AnyGame } from "@party-games/game-sdk";
import type {
  GameInfo,
  HostSnapshot,
  PlayerSnapshot,
  PublicPlayer,
  RoomPhase,
  ScoreEntry,
  TutorialInfo,
} from "@party-games/protocol";

/** Everything the snapshots need, independent of Colyseus. */
export interface RoomSnapshotSource {
  code: string;
  phase: RoomPhase;
  hostConnected: boolean;
  players: readonly PublicPlayer[];
  games: readonly AnyGame[];
  selectedGameId: string | null;
  lastResults: readonly ScoreEntry[] | null;
  scoreboardInMs: number | null;
  tutorial: TutorialInfo | null;
}

export function toGameInfo(game: AnyGame): GameInfo {
  return {
    id: game.id,
    name: game.name,
    description: game.description,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    category: game.category ?? "classic",
    supportsBots: typeof game.decideBot === "function",
  };
}

type BaseSnapshot = Omit<HostSnapshot, "game">;

function buildBase(source: RoomSnapshotSource): BaseSnapshot {
  return {
    code: source.code,
    phase: source.phase,
    hostConnected: source.hostConnected,
    players: source.players.map((player) => ({ ...player })),
    availableGames: source.games.map(toGameInfo),
    selectedGameId: source.selectedGameId,
    lastResults: source.lastResults ? source.lastResults.map((entry) => ({ ...entry })) : null,
    scoreboardInMs: source.scoreboardInMs,
    tutorial: source.tutorial,
  };
}

export function buildHostSnapshot(
  source: RoomSnapshotSource,
  game: { id: string; view: unknown } | null,
): HostSnapshot {
  return { ...buildBase(source), game };
}

export function buildPlayerSnapshot(
  source: RoomSnapshotSource,
  you: string,
  game: { id: string; view: unknown } | null,
  isParticipant = false,
): PlayerSnapshot {
  return { ...buildBase(source), you, isParticipant, game };
}
