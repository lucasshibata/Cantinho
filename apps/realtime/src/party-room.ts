import { Room, ServerError, type Client } from "@colyseus/core";
import type { AnyGame, GameScores } from "@party-games/game-sdk";
import {
  ClientMessage,
  ErrorCode,
  HOST_RECONNECT_TIMEOUT_S,
  MAX_BOTS_PER_ROOM,
  MAX_CLIENT_MESSAGES_PER_SECOND,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_RECONNECT_TIMEOUT_S,
  ServerMessage,
  errorMessages,
  type Avatar,
  type PublicPlayer,
  type RoomPhase,
  type ScoreEntry,
  type ServerMessagePayloads,
} from "@party-games/protocol";
import { GameSession, type SessionHost } from "./game-session";
import {
  parseGameInput,
  parseJoinOptions,
  parseKickPlayer,
  parsePing,
  parseRemoveBot,
  parseSelectGame,
  parseUpdateProfile,
  type ParseResult,
} from "./guards";
import {
  checkGameInput,
  checkKick,
  canControlRoom,
  checkManageBots,
  checkReturnToLobby,
  checkSelectGame,
  canStartFrom,
  checkStartGame,
  checkUpdateProfile,
  type Check,
  type Sender,
} from "./permissions";
import { isNameTaken, pickAvatar, pickBotName, pickColor, pickVipId } from "./player-slots";
import { releaseRoomCode, reserveRoomCode } from "./room-codes";
import { buildScoreEntries } from "./scoring";
import { buildHostSnapshot, buildPlayerSnapshot, toGameInfo } from "./snapshots";
import { createNodeTimers, type Timers } from "./timers";

/** Colyseus close/error code used for rejected joins; the message carries the ErrorCode. */
const JOIN_REJECTED = 4400;

type PartyClient = Client;

type AuthData = { role: "host" } | { role: "player"; name: string; avatar: unknown };

function reject(code: ErrorCode): ServerError {
  return new ServerError(JOIN_REJECTED, code);
}

/**
 * One party: a lobby where players gather, games get picked and played, and scores
 * accumulate. No @colyseus/schema: state lives in plain objects and the server pushes
 * per-client snapshots (coalesced to one per event-loop turn).
 *
 * The list of games is injected by subclassing, see `createPartyRoom`.
 */
export class PartyRoom extends Room {
  protected games: readonly AnyGame[] = [];
  protected timers: Timers = createNodeTimers();

  private code = "";
  private phase: RoomPhase = "lobby";
  private hostSessionId: string | null = null;
  private hostConnected = false;
  private players: PublicPlayer[] = [];
  private selectedGameId: string | null = null;
  private lastResults: ScoreEntry[] | null = null;
  /** `timers.now()` when the running game announced it ends (`Room.announceEnd`), or null. */
  private scoreboardAt: number | null = null;
  private session: GameSession | null = null;
  private flushHandle: NodeJS.Immediate | null = null;
  private disposed = false;
  private botSeq = 0;

  /* ------------------------------- Lifecycle ------------------------------- */

  override onCreate(options: unknown): void {
    const parsed = parseJoinOptions(options);
    if (!parsed.ok || parsed.value.role !== "host") throw reject(ErrorCode.NotAllowed);

    this.maxClients = 100; // limits are enforced by us (MAX_PLAYERS_PER_ROOM) to return `room_full`
    // Flood protection: Colyseus drops clients above this rate. Generous enough for 60 Hz input.
    this.maxMessagesPerSecond = MAX_CLIENT_MESSAGES_PER_SECOND;
    this.code = reserveRoomCode();
    this.roomId = this.code;
    this.registerHandlers();
  }

  override onAuth(client: PartyClient, options: unknown): AuthData {
    const auth = this.authorize(options);
    if (auth.role === "host") this.hostSessionId = client.sessionId;
    return auth;
  }

  override onJoin(client: PartyClient, _options: unknown, auth: AuthData): void {
    if (auth.role === "host") {
      this.hostConnected = true;
    } else {
      const error = this.validatePlayerJoin(auth.name);
      if (error) throw reject(error);
      this.evictStaleSeat(auth.name);
      this.addPlayer(client.sessionId, auth.name, auth.avatar);
    }
    this.scheduleFlush();
  }

  override onDrop(client: PartyClient): void {
    if (this.isHost(client)) {
      this.hostConnected = false;
      this.holdSeat(client, HOST_RECONNECT_TIMEOUT_S);
    } else {
      const player = this.findPlayer(client.sessionId);
      if (!player) return;
      player.connected = false;
      this.session?.playerLeft(player, "disconnected");
      this.holdSeat(client, PLAYER_RECONNECT_TIMEOUT_S);
    }
    this.scheduleFlush();
  }

  override onReconnect(client: PartyClient): void {
    if (this.isHost(client)) {
      this.hostConnected = true;
    } else {
      const player = this.findPlayer(client.sessionId);
      if (!player) return;
      player.connected = true;
      this.session?.playerReconnected(player);
    }
    this.sendSnapshot(client);
    this.scheduleFlush();
  }

  /** Consented leave, or the reconnection window expired. */
  override onLeave(client: PartyClient): void {
    if (this.isHost(client)) {
      this.closeRoom();
    } else if (this.findPlayer(client.sessionId)) {
      this.removePlayer(client.sessionId);
    }
  }

  override onDispose(): void {
    this.disposed = true;
    if (this.flushHandle) clearImmediate(this.flushHandle);
    this.flushHandle = null;
    this.session?.stop();
    this.session = null;
    if (this.code) releaseRoomCode(this.code);
  }

  /* ------------------------------- Joining ------------------------------- */

  private authorize(options: unknown): AuthData {
    const parsed = parseJoinOptions(options);
    if (!parsed.ok) throw reject(parsed.code);
    if (parsed.value.role === "host") {
      if (this.hostSessionId !== null) throw reject(ErrorCode.NotAllowed);
      return { role: "host" };
    }
    const error = this.validatePlayerJoin(parsed.value.name);
    if (error) throw reject(error);
    return parsed.value;
  }

  private validatePlayerJoin(name: string): ErrorCode | null {
    const stale = this.findStaleSeat(name);
    const others = this.players.filter((p) => p !== stale);
    if (others.length >= MAX_PLAYERS_PER_ROOM) return ErrorCode.RoomFull;
    if (isNameTaken(others, name)) return ErrorCode.NameTaken;
    return null;
  }

  /**
   * A human who dropped and is still waiting for the reconnection window keeps the seat
   * only for their own token. Someone coming back with the same name (new tab, cleared
   * storage, "Entrar de novo") takes it over instead of being told the name is taken.
   */
  private findStaleSeat(name: string): PublicPlayer | undefined {
    const wanted = name.toLocaleLowerCase();
    return this.players.find(
      (p) => !p.isBot && !p.connected && p.name.toLocaleLowerCase() === wanted,
    );
  }

  private evictStaleSeat(name: string): void {
    const stale = this.findStaleSeat(name);
    if (stale) this.removePlayer(stale.id);
  }

  private addPlayer(id: string, name: string, requestedAvatar: unknown): void {
    const avatar = pickAvatar(
      requestedAvatar,
      this.players.map((p) => p.avatar),
    );
    const color = pickColor(this.players.map((p) => p.color));
    if (!avatar || !color) throw reject(ErrorCode.RoomFull);
    this.players.push({
      id,
      name,
      avatar,
      color,
      connected: true,
      score: 0,
      isVip: !this.players.some((p) => !p.isBot),
      isBot: false,
    });
  }

  /** Adds a computer player to the roster. Null when the room (or its bot quota) is full. */
  private addBot(): PublicPlayer | null {
    if (this.players.length >= MAX_PLAYERS_PER_ROOM) return null;
    if (this.players.filter((p) => p.isBot).length >= MAX_BOTS_PER_ROOM) return null;
    const avatar = pickAvatar(
      undefined,
      this.players.map((p) => p.avatar),
    );
    const color = pickColor(this.players.map((p) => p.color));
    if (!avatar || !color) return null;
    const bot: PublicPlayer = {
      id: `bot-${++this.botSeq}`,
      name: pickBotName(this.players),
      avatar,
      color,
      connected: true,
      score: 0,
      isVip: false,
      isBot: true,
    };
    this.players.push(bot);
    return bot;
  }

  /**
   * Who plays the game: connected humans plus, when the game supports bots, the roster's
   * bots up to the game's maximum, topped up with new bots until the minimum is met
   * (this is what lets one person play alone). Games without bots never see them.
   */
  private pickParticipants(game: AnyGame): PublicPlayer[] {
    const humans = this.players.filter((p) => !p.isBot && p.connected);
    if (humans.length === 0 || typeof game.decideBot !== "function") return humans;
    const bots = this.players.filter((p) => p.isBot);
    const room = Math.max(0, game.maxPlayers - humans.length);
    const chosen = bots.slice(0, room);
    const wanted =
      humans.length === 1
        ? Math.min(game.maxPlayers, Math.max(game.minPlayers, game.soloPlayers ?? 0))
        : game.minPlayers;
    while (humans.length + chosen.length < wanted) {
      const extra = this.addBot();
      if (!extra) break;
      chosen.push(extra);
    }
    return this.players.filter((p) => humans.includes(p) || chosen.includes(p));
  }

  /* ----------------------------- Reconnection ----------------------------- */

  private holdSeat(client: PartyClient, seconds: number): void {
    // Rejection (window expired) is expected: Colyseus then calls onLeave.
    this.allowReconnection(client, seconds).catch(() => undefined);
  }

  private removePlayer(playerId: string): void {
    const index = this.players.findIndex((p) => p.id === playerId);
    const removed = this.players[index];
    if (!removed) return;
    this.players.splice(index, 1);
    if (removed.isVip) this.reassignVip();
    removed.connected = false;
    this.session?.playerLeft(removed, "left");
    this.scheduleFlush();
  }

  private reassignVip(): void {
    const vipId = pickVipId(this.players);
    for (const player of this.players) player.isVip = player.id === vipId;
  }

  private closeRoom(): void {
    if (this.disposed) return;
    this.broadcast(ServerMessage.RoomClosing, { reason: "host_timeout" });
    void this.disconnect();
  }

  /* ------------------------------- Messages ------------------------------- */

  private registerHandlers(): void {
    this.onMessage(ClientMessage.SelectGame, (c, p) => this.onSelectGame(c, p));
    this.onMessage(ClientMessage.StartGame, (c) => this.onStartGame(c));
    this.onMessage(ClientMessage.ReturnToLobby, (c) => this.onReturnToLobby(c));
    this.onMessage(ClientMessage.KickPlayer, (c, p) => this.onKickPlayer(c, p));
    this.onMessage(ClientMessage.AddBot, (c) => this.onAddBot(c));
    this.onMessage(ClientMessage.RemoveBot, (c, p) => this.onRemoveBot(c, p));
    this.onMessage(ClientMessage.GameInput, (c, p) => this.onGameInput(c, p));
    this.onMessage(ClientMessage.UpdateProfile, (c, p) => this.onUpdateProfile(c, p));
    this.onMessage(ClientMessage.Ping, (c, p) => this.onPing(c, p));
    // Without a wildcard Colyseus disconnects clients that send unknown message types.
    this.onMessage("*", (client) => this.sendError(client, ErrorCode.InvalidMessage));
  }

  private onSelectGame(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const parsed = this.parseOrReport(client, parseSelectGame(payload));
    if (!sender || !parsed) return;
    if (this.reportCheck(client, checkSelectGame(sender, this.phase))) return;
    if (!this.findGame(parsed.gameId)) return this.sendError(client, ErrorCode.UnknownGame);
    this.selectedGameId = parsed.gameId;
    this.scheduleFlush();
  }

  private onStartGame(client: PartyClient): void {
    const sender = this.senderOf(client);
    if (!sender) return;
    const game = this.selectedGameId ? this.findGame(this.selectedGameId) : undefined;
    // Bots are only topped up for someone who may actually start the game.
    const mayStart = canControlRoom(sender) && canStartFrom(this.phase);
    const participants = !game
      ? []
      : mayStart
        ? this.pickParticipants(game)
        : this.players.filter((p) => p.connected && !p.isBot);
    const check = checkStartGame(
      sender,
      this.phase,
      game ? toGameInfo(game) : null,
      participants.length,
    );
    if (this.reportCheck(client, check) || !game) return;

    try {
      this.session = new GameSession(game, participants, this.sessionHost, this.timers);
    } catch (error) {
      this.logFault(error, "createState");
      return this.sendError(client, ErrorCode.GameError);
    }
    this.phase = "playing";
    this.lastResults = null;
    this.scoreboardAt = null;
    this.session.start();
    this.scheduleFlush();
  }

  private onReturnToLobby(client: PartyClient): void {
    const sender = this.senderOf(client);
    if (!sender) return;
    if (this.reportCheck(client, checkReturnToLobby(sender, this.phase))) return;
    this.backToLobby();
  }

  private onAddBot(client: PartyClient): void {
    const sender = this.senderOf(client);
    if (!sender) return;
    if (this.reportCheck(client, checkManageBots(sender, this.phase))) return;
    if (!this.addBot()) return this.sendError(client, ErrorCode.RoomFull);
    this.scheduleFlush();
  }

  private onRemoveBot(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const parsed = this.parseOrReport(client, parseRemoveBot(payload));
    if (!sender || !parsed) return;
    if (this.reportCheck(client, checkManageBots(sender, this.phase))) return;
    if (!this.findPlayer(parsed.playerId)?.isBot)
      return this.sendError(client, ErrorCode.InvalidInput);
    this.removePlayer(parsed.playerId);
  }

  private onKickPlayer(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const parsed = this.parseOrReport(client, parseKickPlayer(payload));
    if (!sender || !parsed) return;
    if (this.reportCheck(client, checkKick(sender))) return;
    if (!this.findPlayer(parsed.playerId)) return this.sendError(client, ErrorCode.InvalidInput);

    // Remove first: the resulting disconnection then finds no player and holds no seat.
    this.removePlayer(parsed.playerId);
    const target = this.clients.getById(parsed.playerId);
    if (target) {
      target.send(ServerMessage.Kicked, {});
      target.leave();
    }
  }

  private onGameInput(client: PartyClient, payload: unknown): void {
    const parsed = this.parseOrReport(client, parseGameInput(payload));
    if (!parsed) return;
    const player = this.findPlayer(client.sessionId);
    const session = this.session;
    const isParticipant = !!player && !!session && session.isParticipant(player.id);
    if (this.reportCheck(client, checkGameInput(isParticipant, this.phase))) return;
    if (!player || !session) return;
    if (!session.handleInput(player.id, parsed.input)) {
      this.sendError(client, ErrorCode.InvalidInput);
    }
  }

  private onUpdateProfile(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const player = this.findPlayer(client.sessionId);
    const result = parseUpdateProfile(payload);
    if (!result.ok) return this.sendError(client, result.code);
    if (!sender || !player) return this.sendError(client, ErrorCode.NotAllowed);
    if (this.reportCheck(client, checkUpdateProfile(sender, this.phase))) return;

    const { name, avatar } = result.value;
    if (name !== undefined && isNameTaken(this.players, name, player.id)) {
      return this.sendError(client, ErrorCode.NameTaken);
    }
    if (avatar !== undefined && !this.isAvatarFree(avatar, player.id)) {
      return this.sendError(client, ErrorCode.InvalidInput);
    }
    if (name !== undefined) player.name = name;
    if (avatar !== undefined) player.avatar = avatar;
    this.scheduleFlush();
  }

  private onPing(client: PartyClient, payload: unknown): void {
    const parsed = this.parseOrReport(client, parsePing(payload));
    if (!parsed) return;
    client.send(ServerMessage.Pong, { sentAt: parsed.sentAt, serverTime: Date.now() });
  }

  /* ------------------------------ Game lifecycle ------------------------------ */

  private readonly sessionHost: SessionHost = {
    getPlayer: (id) => this.findPlayer(id),
    requestSync: () => this.scheduleFlush(),
    emit: (event) => {
      const gameId = this.session?.game.id;
      if (gameId) this.broadcast(ServerMessage.GameEvent, { gameId, event });
    },
    announceEnd: (ms) => {
      this.scoreboardAt = this.timers.now() + ms;
    },
    finish: (scores) => this.finishGame(scores),
    fault: (error, where) => this.abortGame(error, where),
  };

  private finishGame(scores: GameScores): void {
    if (this.phase !== "playing") return;
    // Bots that sat this game out (not in `scores`) stay off the scoreboard.
    const ranked = this.players.filter((p) => !p.isBot || Object.hasOwn(scores, p.id));
    const entries = buildScoreEntries(ranked, scores);
    for (const entry of entries) {
      const player = this.findPlayer(entry.playerId);
      if (player) player.score = entry.total;
    }
    this.lastResults = entries;
    this.phase = "scoreboard";
    this.endSession();
    this.scheduleFlush();
  }

  private backToLobby(): void {
    this.endSession();
    this.phase = "lobby";
    this.lastResults = null;
    this.scheduleFlush();
  }

  private abortGame(error: unknown, where: string): void {
    if (!this.session) return;
    this.logFault(error, where);
    this.backToLobby();
    this.broadcast(ServerMessage.Error, {
      code: ErrorCode.GameError,
      message: errorMessages[ErrorCode.GameError],
    });
  }

  private endSession(): void {
    this.session?.stop();
    this.session = null;
    this.scoreboardAt = null;
  }

  private logFault(error: unknown, where: string): void {
    console.error(`[room ${this.code}] game error in ${where}:`, error);
  }

  /* ------------------------------- Snapshots ------------------------------- */

  private scheduleFlush(): void {
    if (this.flushHandle || this.disposed) return;
    this.flushHandle = setImmediate(() => {
      this.flushHandle = null;
      this.flush();
    });
  }

  private flush(): void {
    for (const client of this.clients) this.sendSnapshot(client);
  }

  private sendSnapshot(client: PartyClient): void {
    if (this.disposed) return;
    const message = this.buildSnapshotFor(client);
    if (message) client.send(ServerMessage.State, message);
  }

  private buildSnapshotFor(client: PartyClient): ServerMessagePayloads["state"] | null {
    const source = {
      code: this.code,
      phase: this.phase,
      hostConnected: this.hostConnected,
      players: this.players,
      games: this.games,
      selectedGameId: this.selectedGameId,
      lastResults: this.lastResults,
      scoreboardInMs:
        this.phase === "playing" && this.scoreboardAt !== null
          ? Math.max(0, Math.round(this.scoreboardAt - this.timers.now()))
          : null,
    };
    const session = this.session;
    const gameId = session?.game.id ?? "";

    if (this.isHost(client)) {
      const view = session ? session.hostView() : undefined;
      if (session && this.session !== session) return this.buildSnapshotFor(client);
      return buildHostSnapshot(source, session ? { id: gameId, view } : null);
    }
    const player = this.findPlayer(client.sessionId);
    if (!player) return null;
    const view = session ? session.playerView(player) : undefined;
    if (session && this.session !== session) return this.buildSnapshotFor(client);
    return buildPlayerSnapshot(
      source,
      player.id,
      session ? { id: gameId, view } : null,
      session?.isParticipant(player.id) ?? false,
    );
  }

  /* -------------------------------- Helpers -------------------------------- */

  private isHost(client: PartyClient): boolean {
    return client.sessionId === this.hostSessionId;
  }

  private findPlayer(id: string): PublicPlayer | undefined {
    return this.players.find((p) => p.id === id);
  }

  private findGame(id: string): AnyGame | undefined {
    return this.games.find((g) => g.id === id);
  }

  private isAvatarFree(avatar: Avatar, exceptId: string): boolean {
    return !this.players.some((p) => p.id !== exceptId && p.avatar === avatar);
  }

  private senderOf(client: PartyClient): Sender | null {
    if (this.isHost(client)) return { role: "host", isVip: false };
    const player = this.findPlayer(client.sessionId);
    return player ? { role: "player", isVip: player.isVip } : null;
  }

  private sendError(client: PartyClient, code: ErrorCode, message?: string): void {
    client.send(ServerMessage.Error, { code, message: message ?? errorMessages[code] });
  }

  /** Reports a failed check to the client. Returns true when the action must stop. */
  private reportCheck(client: PartyClient, check: Check): boolean {
    if (check === null) return false;
    this.sendError(client, check);
    return true;
  }

  private parseOrReport<T>(client: PartyClient, result: ParseResult<T>): T | null {
    if (result.ok) return result.value;
    this.sendError(client, result.code);
    return null;
  }
}

/** Builds a room class that offers exactly `games` (dependency injection for Colyseus). */
export function createPartyRoom(games: readonly AnyGame[], timers?: Timers): new () => PartyRoom {
  return class extends PartyRoom {
    protected override games = games;
    protected override timers = timers ?? createNodeTimers();
  };
}
