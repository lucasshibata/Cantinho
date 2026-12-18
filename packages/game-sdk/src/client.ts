import type { PublicPlayer } from "@party-games/protocol";

/*
 * Props for the React components every game ships (`host.tsx` and `controller.tsx`).
 * Kept free of React imports so this package stays framework-agnostic.
 */

/** Props of a game's host component (the TV). `I`: inputs the TV may send (see `onHostInput`). */
export interface HostViewProps<HV, I = unknown> {
  view: HV;
  players: readonly PublicPlayer[];
  /** Sends a game input from the TV. Only games with `onHostInput` accept it. */
  sendInput(input: I): void;
  /** Last one-off event emitted by the game (for sounds/animations), with a unique key. */
  lastEvent: { key: number; event: unknown } | null;
}

/** Props of a game's controller component (the phone). */
export interface ControllerViewProps<PV, I> {
  view: PV;
  /** The player holding this phone. */
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  /** Sends a game input to the server. The server validates it. */
  sendInput(input: I): void;
  lastEvent: { key: number; event: unknown } | null;
}
