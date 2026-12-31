import type { GameCategory, PublicPlayer } from "@party-games/protocol";
import type { BotPlan } from "./bots";

/**
 * Player as seen by a game. Same shape as the public player in the protocol,
 * so games can show names/avatars/colors in their views.
 */
export type GamePlayer = Readonly<PublicPlayer>;

/** Cancels a scheduled callback. Safe to call more than once. */
export type Cancel = () => void;

/** Why a participant stopped being active: dropped (may come back) or gone for good. */
export type LeaveReason = "disconnected" | "left";

/**
 * Final score of each player in one game, keyed by player id, in the game's own scale. The room
 * only uses it to rank them (higher is better; 0 or less = no place) and gives the same points
 * per place in every game (`PLACE_POINTS` in `apps/realtime/src/scoring.ts`).
 */
export type GameScores = Readonly<Record<string, number>>;

/**
 * What a game sees of the room. Implemented by `apps/realtime` (on top of Colyseus)
 * and by `createTestRoom` (for unit tests). Games never touch Colyseus directly.
 */
export interface Room<S> {
  /** The game's own mutable state, created by `Game.createState`. */
  state: S;
  /**
   * Participants: the players present when the game started (includes temporarily
   * disconnected ones). Players who join mid-game are spectators until the next game,
   * unless the game sets `acceptsLatePlayers`.
   */
  readonly players: readonly GamePlayer[];
  /** Looks up a participant by id. */
  getPlayer(playerId: string): GamePlayer | undefined;
  /** Milliseconds, monotonic within the room. Use it instead of Date.now(). */
  now(): number;
  /** Random float in [0, 1). Seedable in tests. Use it instead of Math.random(). */
  random(): number;
  /** Runs `callback` after `ms`. Pending callbacks are cancelled when the game ends. */
  schedule(ms: number, callback: () => void): Cancel;
  /**
   * Pushes the current views to host and controllers.
   * The runtime already syncs after every input, join/leave and scheduled callback,
   * so games only need this inside `tick` (the runtime never syncs after a tick by itself:
   * real-time games choose their own cadence) or when mutating state elsewhere.
   */
  sync(): void;
  /** Sends a one-off event (sound/animation cue) to the host and all controllers. */
  emit(event: unknown): void;
  /**
   * Finishes the game: the room ranks `scores`, adds the points of each place to the totals and shows the scoreboard.
   * Include every current participant (0 allowed); ids of players who left are ignored.
   */
  endGame(scores: GameScores): void;
  /**
   * Tells the room that `endGame` will be called in about `ms` (the final screen's timer), so
   * the TV and the phones show a countdown to the room scoreboard. Call it when scheduling that
   * timer (calling again replaces the deadline; null calls it off, e.g. for a rematch). Purely informative: it does not end the game.
   */
  announceEnd(ms: number | null): void;
}

/**
 * Contract every game implements (see CLAUDE.md, "Contrato de um jogo").
 *
 * Type params: S = server state, I = validated input, HV = host view, PV = player view.
 * Views must be plain JSON-serializable objects: they are sent over the network.
 */
export interface Game<S, I, HV, PV> {
  id: string;
  /** Display name (pt-BR). */
  name: string;
  /** One-line description (pt-BR) for the lobby. */
  description: string;
  minPlayers: number;
  maxPlayers: number;
  /** Lobby section. Defaults to "classic"; use "motion" when the phone's sensors are the controls. */
  category?: GameCategory;
  /**
   * Humans who enter the room while the game runs (or come back and weren't playing) become
   * participants right away, up to `maxPlayers`. The game then gets `onPlayerJoin` with a
   * player it has never seen, so it must not assume state for every id. Bots never join late.
   */
  acceptsLatePlayers?: boolean;
  /**
   * Shows the animated tutorial (`games/<id>/tutorial.tsx`, listed in the web app's
   * `games/tutorials.ts`) before a match started from the lobby. The game itself only starts
   * after it: nothing changes in the rules.
   */
  hasTutorial?: boolean;

  /** Builds the initial state for a match with these players. Must be pure. */
  createState(players: readonly GamePlayer[], random: () => number): S;

  /**
   * Validates an untrusted input coming from a controller.
   * Return null to reject it (the runtime answers with an `invalid_input` error).
   */
  parseInput(input: unknown): I | null;

  onStart(room: Room<S>): void;
  /**
   * A participant reconnected while this game is running (`player.connected` is true), or,
   * with `acceptsLatePlayers`, a new participant joined.
   */
  onPlayerJoin(room: Room<S>, player: GamePlayer): void;
  /**
   * A participant dropped (`reason` "disconnected": `player.connected` is false, may come back)
   * or left for good (`reason` "left": no longer in `room.players`; their points are discarded).
   * Games must not wait forever for absent players.
   */
  onPlayerLeave(room: Room<S>, player: GamePlayer, reason: LeaveReason): void;
  /** A validated input from a participant. Check the phase of the game before acting. */
  onInput(room: Room<S>, player: GamePlayer, input: I): void;
  /**
   * An input sent by the TV (host). Optional: games whose TV has controls implement it (the
   * TV never decides rules, it only asks, like a phone). Already validated by `parseInput`;
   * the game checks which inputs the TV may send. Without it the runtime rejects TV inputs.
   */
  onHostInput?(room: Room<S>, input: I): void;
  /** The TV dropped (`connected` false) or came back while this game is running. */
  onHostConnection?(room: Room<S>, connected: boolean): void;
  /**
   * High-frequency inputs (e.g. phone orientation at 60 Hz) can be declared "quiet": after
   * them the runtime does NOT push views to the clients. The game must sync by itself
   * (usually in `tick`, with `room.sync()` at a lower rate).
   */
  isQuietInput?(input: I): boolean;

  /**
   * Bots: what a computer player (`player.isBot`) wants to do right now, or null to wait.
   * Implementing it makes the game accept bots (a human can play alone). The runtime calls it
   * every `botTickMs`; reaction time comes from `BotPlan.delayMs`. Read only what a human
   * would see (own hand, public board): no peeking at secrets. The input still goes through
   * `parseInput` and `onInput`, so the rules stay in one place.
   */
  decideBot?(room: Room<S>, bot: GamePlayer): BotPlan<I> | null;
  /**
   * Table size when ONE human plays alone with bots (at least `minPlayers`). Lets a social game
   * feel alive without forcing bots on groups. Defaults to `minPlayers`.
   */
  soloPlayers?: number;
  /**
   * Valid table sizes, when not every number between `minPlayers` and `maxPlayers` is one (e.g.
   * even teams): the room adds bots up to the next size. Needs `decideBot`.
   */
  tableSizes?: readonly number[];
  /** How often bots look at the game, in ms. Default 250; real-time games use a smaller value. */
  botTickMs?: number;

  /** Real-time games only: called `tickRate` times per second. `dt` is in milliseconds. */
  tick?(room: Room<S>, dt: number): void;
  /** Ticks per second (20 to 60). Required when `tick` is defined. */
  tickRate?: number;

  /**
   * What the TV shows. Must not leak secrets meant for single players.
   * Clients don't share the server clock: send durations (e.g. `remainingMs`), not timestamps.
   */
  getHostView(room: Room<S>): HV;
  /** What one phone shows. `player` may be a spectator who is not in `room.players`. */
  getPlayerView(room: Room<S>, player: GamePlayer): PV;
}

/**
 * Erases the generics so the runtime can keep games of different types in one registry.
 * Safe because the runtime only passes values produced by the same game.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- registry needs variance escape hatch
export type AnyGame = Game<any, any, unknown, unknown>;

/** Identity helper that gives type inference when declaring a game. */
export function defineGame<S, I, HV, PV>(game: Game<S, I, HV, PV>): Game<S, I, HV, PV> {
  return game;
}
