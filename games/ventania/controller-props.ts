import type { PublicPlayer } from "@party-games/protocol";
import { T } from "./controller-texts";
import type { PlayerView } from "./types";
import type { Sender } from "./use-request-id";

export interface PhaseProps {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  /** Player id -> room color. */
  colors: Readonly<Record<string, string>>;
  sender: Sender;
  onRules(): void;
}

export function nameOf(players: readonly PublicPlayer[], id: string | null): string {
  return players.find((p) => p.id === id)?.name ?? T.someone;
}
