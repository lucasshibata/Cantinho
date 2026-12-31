import { createBotRunner, type BotRunner } from "@party-games/game-sdk";
import type {
  AnyGame,
  Cancel,
  GamePlayer,
  GameScores,
  LeaveReason,
  Room,
} from "@party-games/game-sdk";
import { secureRandom } from "./secure-random";
import type { Timers } from "./timers";

/** What a running game needs from the room that hosts it. */
export interface SessionHost {
  /** Live lookup in the room roster; undefined once the player left for good. */
  getPlayer(playerId: string): GamePlayer | undefined;
  /** Asks the room to push fresh snapshots (coalesced by the room). */
  requestSync(): void;
  emit(event: unknown): void;
  /** The game announced that `endGame` comes in `ms`. */
  announceEnd(ms: number | null): void;
  /** The game called `endGame`. */
  finish(scores: GameScores): void;
  /** A game callback threw. The room must abort the game. */
  fault(error: unknown, where: string): void;
}

/**
 * Runs one match of a game. Implements the game-sdk `Room` contract on top of the
 * room roster, and shields the server from exceptions thrown by game code.
 */
export class GameSession implements Room<unknown> {
  state: unknown;
  private readonly participantIds: string[];
  private readonly cancels = new Set<Cancel>();
  private stopTick: Cancel | null = null;
  private stopBots: Cancel | null = null;
  private botRunner: BotRunner | null = null;
  private stopped = false;
  private ended = false;

  constructor(
    readonly game: AnyGame,
    participants: readonly GamePlayer[],
    private readonly host: SessionHost,
    private readonly timers: Timers,
    readonly random: () => number = secureRandom,
  ) {
    this.participantIds = participants.map((p) => p.id);
    this.state = game.createState(participants, random);
  }

  /* ----------------------------- Room<S> contract ----------------------------- */

  get players(): readonly GamePlayer[] {
    const result: GamePlayer[] = [];
    for (const id of this.participantIds) {
      const player = this.host.getPlayer(id);
      if (player) result.push(player);
    }
    return result;
  }

  getPlayer(playerId: string): GamePlayer | undefined {
    return this.participantIds.includes(playerId) ? this.host.getPlayer(playerId) : undefined;
  }

  now(): number {
    return this.timers.now();
  }

  schedule(ms: number, callback: () => void): Cancel {
    if (this.stopped) return () => undefined;
    const cancel: Cancel = this.timers.setTimeout(
      () => {
        this.cancels.delete(cancel);
        this.run("schedule", callback);
        this.afterCallback();
      },
      Math.max(0, ms),
    );
    this.cancels.add(cancel);
    return () => {
      cancel();
      this.cancels.delete(cancel);
    };
  }

  sync(): void {
    if (!this.stopped) this.host.requestSync();
  }

  emit(event: unknown): void {
    if (!this.stopped) this.host.emit(event);
  }

  announceEnd(ms: number | null): void {
    if (this.stopped || this.ended) return;
    this.host.announceEnd(ms === null ? null : Math.max(0, ms));
    this.host.requestSync();
  }

  endGame(scores: GameScores): void {
    if (this.stopped || this.ended) return;
    this.ended = true;
    this.host.finish(scores);
  }

  /* ------------------------------ Runtime entry points ------------------------------ */

  isParticipant(playerId: string): boolean {
    return this.participantIds.includes(playerId);
  }

  start(): void {
    this.run("onStart", () => this.game.onStart(this));
    this.startTick();
    this.startBots();
    this.afterCallback();
  }

  /** Parses and forwards an input. Returns false when the game rejected it. */
  handleInput(playerId: string, rawInput: unknown): boolean {
    const player = this.getPlayer(playerId);
    if (!player || this.stopped) return false;
    let parsed: unknown;
    try {
      parsed = this.game.parseInput(rawInput);
    } catch (error) {
      this.host.fault(error, "parseInput");
      return true;
    }
    if (parsed === null) return false;
    this.run("onInput", () => this.game.onInput(this, player, parsed));
    let quiet = false;
    this.run("isQuietInput", () => {
      quiet = this.game.isQuietInput?.(parsed) === true;
    });
    if (!quiet) this.afterCallback();
    return true;
  }

  /** Parses and forwards a TV input. Returns false when the game rejected (or takes none). */
  handleHostInput(rawInput: unknown): boolean {
    const { onHostInput } = this.game;
    if (this.stopped || !onHostInput) return false;
    let parsed: unknown;
    try {
      parsed = this.game.parseInput(rawInput);
    } catch (error) {
      this.host.fault(error, "parseInput");
      return true;
    }
    if (parsed === null) return false;
    this.run("onHostInput", () => onHostInput.call(this.game, this, parsed));
    this.afterCallback();
    return true;
  }

  /** Admits a human who arrived mid-game, when the game takes late players and has a seat. */
  playerJoined(player: GamePlayer): void {
    if (this.stopped || !this.game.acceptsLatePlayers || player.isBot || !player.connected) return;
    if (this.isParticipant(player.id) || this.players.length >= this.game.maxPlayers) return;
    this.participantIds.push(player.id);
    this.run("onPlayerJoin", () => this.game.onPlayerJoin(this, player));
    this.afterCallback();
  }

  playerReconnected(player: GamePlayer): void {
    if (!this.isParticipant(player.id)) return this.playerJoined(player);
    this.run("onPlayerJoin", () => this.game.onPlayerJoin(this, player));
    this.afterCallback();
  }

  /** The TV dropped or came back. */
  hostConnection(connected: boolean): void {
    const { onHostConnection } = this.game;
    if (this.stopped || !onHostConnection) return;
    this.run("onHostConnection", () => onHostConnection.call(this.game, this, connected));
    this.afterCallback();
  }

  /** Player dropped (still in the roster) or left for good (already removed from it). */
  playerLeft(player: GamePlayer, reason: LeaveReason): void {
    if (!this.isParticipant(player.id)) return;
    this.run("onPlayerLeave", () => this.game.onPlayerLeave(this, player, reason));
    this.afterCallback();
  }

  /** Returns undefined (after reporting a fault) when the game's view code throws. */
  hostView(): unknown {
    return this.view("getHostView", () => this.game.getHostView(this));
  }

  playerView(player: GamePlayer): unknown {
    return this.view("getPlayerView", () => this.game.getPlayerView(this, player));
  }

  /** Cancels timers and the tick. Safe to call more than once. */
  stop(): void {
    this.stopped = true;
    this.stopTick?.();
    this.stopTick = null;
    this.stopBots?.();
    this.stopBots = null;
    this.botRunner?.reset();
    for (const cancel of this.cancels) cancel();
    this.cancels.clear();
  }

  /* --------------------------------- Internals --------------------------------- */

  private startTick(): void {
    const { tick, tickRate } = this.game;
    if (this.stopped || !tick || !tickRate || tickRate <= 0) return;
    const intervalMs = 1000 / tickRate;
    let last = this.timers.now();
    this.stopTick = this.timers.setInterval(() => {
      const now = this.timers.now();
      const dt = now - last;
      last = now;
      // No automatic sync: real-time games call `room.sync()` at their own cadence.
      this.run("tick", () => tick.call(this.game, this, dt));
    }, intervalMs);
  }

  /**
   * Bots think on their own timer. They only play while a human is connected: a match
   * between bots nobody watches (everyone dropped) just waits.
   */
  private startBots(): void {
    const { decideBot, botTickMs } = this.game;
    if (this.stopped || !decideBot) return;
    if (!this.players.some((p) => p.isBot)) return;
    const runner = createBotRunner<unknown>({
      botIds: () => {
        const players = this.players;
        if (!players.some((p) => !p.isBot && p.connected)) return [];
        return players.filter((p) => p.isBot).map((p) => p.id);
      },
      decide: (botId) => {
        const bot = this.getPlayer(botId);
        if (!bot) return null;
        let plan: ReturnType<typeof decideBot> = null;
        this.run("decideBot", () => {
          plan = decideBot.call(this.game, this, bot);
        });
        return plan;
      },
      submit: (botId, input) => {
        this.handleInput(botId, input);
      },
      now: () => this.timers.now(),
    });
    this.botRunner = runner;
    this.stopBots = this.timers.setInterval(
      () => {
        // Bot inputs sync through `handleInput` (unless quiet), like a phone's.
        runner.step();
      },
      Math.max(16, botTickMs ?? 250),
    );
  }

  private view(where: string, build: () => unknown): unknown {
    try {
      return build();
    } catch (error) {
      this.host.fault(error, where);
      return undefined;
    }
  }

  private run(where: string, callback: () => void): void {
    if (this.stopped) return;
    try {
      callback();
    } catch (error) {
      this.host.fault(error, where);
    }
  }

  private afterCallback(): void {
    if (!this.stopped) this.host.requestSync();
  }
}
