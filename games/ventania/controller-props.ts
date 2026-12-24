import type { PublicPlayer } from "@party-games/protocol";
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
