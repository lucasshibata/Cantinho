import { createHash } from "node:crypto";
import { CloseCode, Room, ServerError, type Client } from "@colyseus/core";
import type { AnyGame, Cancel, GameScores } from "@party-games/game-sdk";
import {
  ClientMessage,
  ErrorCode,
  HOST_RECONNECT_TIMEOUT_S,
  MAX_BOTS_PER_ROOM,
  MAX_CLIENT_MESSAGES_PER_SECOND,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_RECONNECT_TIMEOUT_S,
  ServerMessage,
  TUTORIAL_START_DELAY_MS,
  errorMessages,
  type Avatar,
  type PublicPlayer,
  type RoomPhase,
  type ScoreEntry,
  type ServerMessagePayloads,
  type TutorialInfo,
} from "@party-games/protocol";
import { logRoom } from "./log";
import { GameSession, type SessionHost } from "./game-session";
import {
  parseGameInput,
  parseJoinOptions,
  parseKickPlayer,
  parsePing,
  parseRemoveBot,
  parseSelectGame,
  parseTransferVip,
  parseTutorialReady,
  parseUpdateProfile,
  type ParseResult,
} from "./guards";
import {
  checkGameInput,
  checkHostGameInput,
  checkKick,
  checkManageBots,
  checkReturnToLobby,
  checkSelectGame,
  checkSkipTutorial,
  checkStartGame,
  checkTransferVip,
  checkTutorialReady,
  checkUpdateProfile,
  type Check,
  type Sender,
} from "./permissions";
import { isNameTaken, pickAvatar, pickBotName, pickColor, pickVipId } from "./player-slots";
import { releaseRoomCode, reserveRoomCode } from "./room-codes";
import { buildScoreEntries, roomPoints } from "./scoring";
import { buildHostSnapshot, buildPlayerSnapshot, toGameInfo } from "./snapshots";
import { createNodeTimers, type Timers } from "./timers";

/** Colyseus close/error code used for rejected joins; the message carries the ErrorCode. */
const JOIN_REJECTED = 4400;

type PartyClient = Client;
type Hold = ReturnType<Room["allowReconnection"]>;

type AuthData =
  | { role: "host" }
  | { role: "player"; name: string; avatar: unknown; keyHash: string | null };

/** The "how to play" screen that comes before a match. */
interface TutorialState {
  readonly game: AnyGame;
  /** Humans who will play: the ones connected at the start plus late arrivals, up to the maximum. */
  readonly seated: Set<string>;
  readonly ready: Set<string>;
  /** Pending start once everybody is ready. */
  start: { at: number; cancel: Cancel } | null;
}

/** The resume secret is only ever kept hashed. */
function hashKey(key: string | undefined): string | null {
  return key ? createHash("sha256").update(key).digest("hex") : null;
}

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
  private tutorial: TutorialState | null = null;
  private flushHandle: NodeJS.Immediate | null = null;
  private disposed = false;
  private botSeq = 0;
  private playerSeq = 0;
  /** Connection (Colyseus sessionId) -> stable player id. Identity is not the connection. */
  private readonly sessionToPlayer = new Map<string, string>();
  private readonly playerToSession = new Map<string, string>();
  /** Hash of each human's resume key (never sent to any client). */
  private readonly seatKeys = new Map<string, string>();
  /** Pending `allowReconnection` windows, by player id, so a resume can cancel them. */
  private readonly holds = new Map<string, Hold>();
  /** `timers.now()` when each human (by player id) lost the connection; the host uses "host". */
  private readonly dropStartedAt = new Map<string, number>();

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
      logRoom(this.code, "host_join");
    } else {
      const resumed = this.findResumeSeat(auth.keyHash, auth.name);
      if (resumed) {
        this.resumeSeat(resumed, client, auth.keyHash);
      } else {
        const error = this.validatePlayerJoin(auth.name);
        if (error) throw reject(error);
        const added = this.addPlayer(client, auth.name, auth.avatar, auth.keyHash);
        // Games with `acceptsLatePlayers` seat them in the running match.
        this.session?.playerJoined(added);
        this.seatInTutorial(added);
      }
    }
    this.scheduleFlush();
  }

  override onDrop(client: PartyClient): void {
    if (this.isHost(client)) {
      this.hostConnected = false;
      this.dropStartedAt.set("host", this.timers.now());
      logRoom(this.code, "host_drop");
      this.session?.hostConnection(false);
      this.holdSeat(client, HOST_RECONNECT_TIMEOUT_S, null);
    } else {
      const player = this.playerOf(client);
      if (!player) return;
      player.connected = false;
      this.dropStartedAt.set(player.id, this.timers.now());
      logRoom(this.code, "drop", { player: player.id });
      this.session?.playerLeft(player, "disconnected");
      this.refreshTutorial();
      this.holdSeat(client, PLAYER_RECONNECT_TIMEOUT_S, player.id);
    }
    this.scheduleFlush();
  }

  override onReconnect(client: PartyClient): void {
    if (this.isHost(client)) {
      this.hostConnected = true;
      logRoom(this.code, "host_reconnect", { downSec: this.takeDropSeconds("host") });
      this.session?.hostConnection(true);
    } else {
      const player = this.playerOf(client);
      if (!player) return;
      logRoom(this.code, "reconnect", {
        player: player.id,
        downSec: this.takeDropSeconds(player.id),
      });
      this.holds.delete(player.id);
      player.connected = true;
      this.session?.playerReconnected(player);
      this.refreshTutorial();
    }
    this.sendSnapshot(client);
    this.scheduleFlush();
  }

  /** Consented leave, or the reconnection window expired. */
  override onLeave(client: PartyClient, code?: number): void {
    const how = code === CloseCode.CONSENTED ? "consented" : "expired";
    if (this.isHost(client)) {
      logRoom(this.code, "host_leave", { how });
      this.closeRoom();
    } else {
      const player = this.playerOf(client);
      if (player) {
        logRoom(this.code, "leave", { player: player.id, how });
        this.removePlayer(player.id);
      }
    }
  }

  override onDispose(): void {
    this.disposed = true;
    logRoom(this.code, "dispose", { players: this.players.length });
    if (this.flushHandle) clearImmediate(this.flushHandle);
    this.flushHandle = null;
    this.session?.stop();
    this.session = null;
    this.closeTutorial();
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
    const { name, avatar } = parsed.value;
    const keyHash = hashKey(parsed.value.playerKey);
    if (!this.findResumeSeat(keyHash, name)) {
      const error = this.validatePlayerJoin(name);
      if (error) throw reject(error);
    }
    return { role: "player", name, avatar, keyHash };
  }

  private validatePlayerJoin(name: string): ErrorCode | null {
    if (this.players.length >= MAX_PLAYERS_PER_ROOM) return ErrorCode.RoomFull;
    if (isNameTaken(this.players, name)) return ErrorCode.NameTaken;
    return null;
  }

  /**
   * The seat a joiner gets back: the one holding their resume key (any state), or else a
   * human seat with the same name that is disconnected (new tab, cleared storage,
   * "Entrar de novo"). A connected human with that name is NOT taken over (name in use).
   */
  private findResumeSeat(keyHash: string | null, name: string): PublicPlayer | undefined {
    if (keyHash) {
      for (const [playerId, stored] of this.seatKeys) {
        const seat = this.findPlayer(playerId);
        if (stored === keyHash && seat) return seat;
      }
    }
    const wanted = name.toLocaleLowerCase();
    return this.players.find(
      (p) => !p.isBot && !p.connected && p.name.toLocaleLowerCase() === wanted,
    );
  }

  /** Binds an existing seat to a new connection, cleanly detaching the previous one. */
  private resumeSeat(player: PublicPlayer, client: PartyClient, keyHash: string | null): void {
    const oldSession = this.playerToSession.get(player.id);
    const oldClient = oldSession
      ? this.clients.find((c) => c.sessionId === oldSession)
      : undefined;
    logRoom(this.code, "resume", {
      player: player.id,
      via: keyHash && this.seatKeys.get(player.id) === keyHash ? "key" : "name",
      oldAttached: oldClient !== undefined,
      downSec: this.takeDropSeconds(player.id),
    });
    if (oldSession) {
      // Unmapping first makes the old client's later onDrop/onLeave no-ops.
      this.sessionToPlayer.delete(oldSession);
      if (oldClient) {
        oldClient.send(ServerMessage.SessionReplaced, {});
        oldClient.leave();
      }
    }
    const hold = this.holds.get(player.id);
    if (hold) {
      this.holds.delete(player.id);
      hold.reject(false);
    }
    this.bindSeat(player.id, client.sessionId);
    if (keyHash) this.seatKeys.set(player.id, keyHash);
    const wasConnected = player.connected;
    player.connected = true;
    if (wasConnected) this.session?.playerJoined(player);
    else this.session?.playerReconnected(player);
    this.refreshTutorial();
  }

  /** Seconds since the drop of `id` (and forgets it), or null when no drop was recorded. */
  private takeDropSeconds(id: string): number | null {
    const at = this.dropStartedAt.get(id);
    this.dropStartedAt.delete(id);
    return at === undefined ? null : Math.round((this.timers.now() - at) / 1000);
  }

  private bindSeat(playerId: string, sessionId: string): void {
    this.sessionToPlayer.set(sessionId, playerId);
    this.playerToSession.set(playerId, sessionId);
  }

  private playerOf(client: PartyClient): PublicPlayer | undefined {
    const id = this.sessionToPlayer.get(client.sessionId);
    return id === undefined ? undefined : this.findPlayer(id);
  }

  private clientOf(playerId: string): PartyClient | undefined {
    const sessionId = this.playerToSession.get(playerId);
    return sessionId === undefined
      ? undefined
      : this.clients.find((c) => c.sessionId === sessionId);
  }

  private addPlayer(
    client: PartyClient,
    name: string,
    requestedAvatar: unknown,
    keyHash: string | null,
  ): PublicPlayer {
    const avatar = pickAvatar(
      requestedAvatar,
      this.players.map((p) => p.avatar),
    );
    const color = pickColor(this.players.map((p) => p.color));
    if (!avatar || !color) throw reject(ErrorCode.RoomFull);
    const id = `p-${++this.playerSeq}`;
    const player: PublicPlayer = {
      id,
      name,
      avatar,
      color,
      connected: true,
      score: 0,
      isVip: !this.players.some((p) => !p.isBot),
      isBot: false,
    };
    this.players.push(player);
    this.bindSeat(id, client.sessionId);
    if (keyHash) this.seatKeys.set(id, keyHash);
    logRoom(this.code, "join", { player: id, players: this.players.length });
    return player;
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
   * Who plays the game: `humans` plus, when the game supports bots, the roster's
   * bots up to the game's maximum, topped up with new bots until the minimum is met
   * (this is what lets one person play alone). Games without bots never see them.
   */
  private pickParticipants(game: AnyGame, humans: readonly PublicPlayer[]): PublicPlayer[] {
    if (humans.length === 0 || typeof game.decideBot !== "function") return [...humans];
    const bots = this.players.filter((p) => p.isBot);
    const room = Math.max(0, game.maxPlayers - humans.length);
    const chosen = bots.slice(0, room);
    const minimum =
      humans.length === 1
        ? Math.min(game.maxPlayers, Math.max(game.minPlayers, game.soloPlayers ?? 0))
        : game.minPlayers;
    const seated = Math.max(minimum, humans.length + chosen.length);
    const wanted = game.tableSizes?.find((size) => size >= seated) ?? seated;
    while (humans.length + chosen.length < wanted) {
      const extra = this.addBot();
      if (!extra) break;
      chosen.push(extra);
    }
    return this.players.filter((p) => humans.includes(p) || chosen.includes(p));
  }

  /* ----------------------------- Reconnection ----------------------------- */

  private holdSeat(client: PartyClient, seconds: number, playerId: string | null): void {
    const hold = this.allowReconnection(client, seconds);
    if (playerId) this.holds.set(playerId, hold);
    // Rejection (window expired or seat resumed) is expected: Colyseus then calls onLeave.
    hold.catch(() => {
      if (playerId && this.holds.get(playerId) === hold) this.holds.delete(playerId);
    });
  }

  private removePlayer(playerId: string): void {
    const index = this.players.findIndex((p) => p.id === playerId);
    const removed = this.players[index];
    if (!removed) return;
    this.players.splice(index, 1);
    const sessionId = this.playerToSession.get(playerId);
    if (sessionId !== undefined) this.sessionToPlayer.delete(sessionId);
    this.playerToSession.delete(playerId);
    this.seatKeys.delete(playerId);
    this.holds.delete(playerId);
    this.dropStartedAt.delete(playerId);
    if (removed.isVip) this.reassignVip();
    removed.connected = false;
    this.session?.playerLeft(removed, "left");
    this.unseatFromTutorial(playerId);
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
    this.onMessage(ClientMessage.TutorialReady, (c, p) => this.onTutorialReady(c, p));
    this.onMessage(ClientMessage.SkipTutorial, (c) => this.onSkipTutorial(c));
    this.onMessage(ClientMessage.ReturnToLobby, (c) => this.onReturnToLobby(c));
    this.onMessage(ClientMessage.KickPlayer, (c, p) => this.onKickPlayer(c, p));
    this.onMessage(ClientMessage.TransferVip, (c, p) => this.onTransferVip(c, p));
    this.onMessage(ClientMessage.AddBot, (c) => this.onAddBot(c));
    this.onMessage(ClientMessage.RemoveBot, (c, p) => this.onRemoveBot(c, p));
    this.onMessage(ClientMessage.GameInput, (c, p) => this.onGameInput(c, p));
    this.onMessage(ClientMessage.HostGameInput, (c, p) => this.onHostGameInput(c, p));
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
    const humans = this.players.filter((p) => !p.isBot && p.connected);
    // Bots fill the missing seats (they are only created when the match really opens).
    const fillsWithBots = typeof game?.decideBot === "function" && humans.length > 0;
    const seats = fillsWithBots ? Math.max(humans.length, game.minPlayers) : humans.length;
    const check = checkStartGame(sender, this.phase, game ? toGameInfo(game) : null, seats);
    if (this.reportCheck(client, check) || !game) return;

    if (game.hasTutorial && this.phase === "lobby") this.openTutorial(game, humans);
    else if (!this.beginMatch(game, humans)) this.sendError(client, ErrorCode.GameError);
  }

  /** Opens the match. False when the game failed to start (the room stays where it was). */
  private beginMatch(game: AnyGame, humans: readonly PublicPlayer[]): boolean {
    const participants = this.pickParticipants(game, humans);
    let session: GameSession;
    try {
      session = new GameSession(game, participants, this.sessionHost, this.timers);
    } catch (error) {
      this.logFault(error, "createState");
      return false;
    }
    this.closeTutorial();
    this.session = session;
    this.phase = "playing";
    this.lastResults = null;
    this.scoreboardAt = null;
    session.start();
    // Whoever dropped during the tutorial keeps the seat; the game treats it as any other drop.
    for (const player of humans) {
      if (!player.connected) this.session?.playerLeft(player, "disconnected");
    }
    this.scheduleFlush();
    return true;
  }

  /* -------------------------------- Tutorial -------------------------------- */

  private openTutorial(game: AnyGame, humans: readonly PublicPlayer[]): void {
    this.tutorial = {
      game,
      seated: new Set(humans.map((p) => p.id)),
      ready: new Set(),
      start: null,
    };
    this.phase = "tutorial";
    this.scheduleFlush();
  }

  private closeTutorial(): void {
    this.tutorial?.start?.cancel();
    this.tutorial = null;
  }

  /** Someone who enters the room during the tutorial still makes it into the match. */
  private seatInTutorial(player: PublicPlayer): void {
    const tutorial = this.tutorial;
    if (!tutorial || tutorial.seated.size >= tutorial.game.maxPlayers) return;
    tutorial.seated.add(player.id);
    this.refreshTutorial();
  }

  private unseatFromTutorial(playerId: string): void {
    const tutorial = this.tutorial;
    if (!tutorial) return;
    tutorial.seated.delete(playerId);
    tutorial.ready.delete(playerId);
    if (tutorial.seated.size === 0) this.backToLobby();
    else this.refreshTutorial();
  }

  /** Arms (or calls off) the start: every connected player must be ready, and at least one. */
  private refreshTutorial(): void {
    const tutorial = this.tutorial;
    if (!tutorial) return;
    const present = this.tutorialHumans(tutorial).filter((p) => p.connected);
    const allReady = present.length > 0 && present.every((p) => tutorial.ready.has(p.id));
    if (!allReady) {
      tutorial.start?.cancel();
      tutorial.start = null;
    } else if (!tutorial.start) {
      tutorial.start = {
        at: this.timers.now() + TUTORIAL_START_DELAY_MS,
        cancel: this.timers.setTimeout(() => this.finishTutorial(), TUTORIAL_START_DELAY_MS),
      };
    }
    this.scheduleFlush();
  }

  private tutorialHumans(tutorial: TutorialState): PublicPlayer[] {
    return this.players.filter((p) => tutorial.seated.has(p.id));
  }

  private finishTutorial(): void {
    const tutorial = this.tutorial;
    if (!tutorial) return;
    const humans = this.tutorialHumans(tutorial);
    const enough =
      typeof tutorial.game.decideBot === "function" || humans.length >= tutorial.game.minPlayers;
    if (enough && this.beginMatch(tutorial.game, humans)) return;
    this.backToLobby();
    const code = enough ? ErrorCode.GameError : ErrorCode.NotEnoughPlayers;
    this.broadcast(ServerMessage.Error, { code, message: errorMessages[code] });
  }

  private onTutorialReady(client: PartyClient, payload: unknown): void {
    const parsed = this.parseOrReport(client, parseTutorialReady(payload));
    if (!parsed) return;
    const player = this.playerOf(client);
    const tutorial = this.tutorial;
    const isSeated = !!player && !!tutorial?.seated.has(player.id);
    if (this.reportCheck(client, checkTutorialReady(isSeated, this.phase))) return;
    if (!player || !tutorial) return;
    if (parsed.ready) tutorial.ready.add(player.id);
    else tutorial.ready.delete(player.id);
    this.refreshTutorial();
  }

  private onSkipTutorial(client: PartyClient): void {
    const sender = this.senderOf(client);
    if (!sender) return;
    if (this.reportCheck(client, checkSkipTutorial(sender, this.phase))) return;
    this.finishTutorial();
  }

  private tutorialInfo(): TutorialInfo | null {
    const tutorial = this.tutorial;
    if (!tutorial) return null;
    return {
      gameId: tutorial.game.id,
      playerIds: [...tutorial.seated],
      readyIds: [...tutorial.ready],
      startsInMs: tutorial.start
        ? Math.max(0, Math.round(tutorial.start.at - this.timers.now()))
        : null,
    };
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
    const target = this.clientOf(parsed.playerId);
    logRoom(this.code, "kick", { player: parsed.playerId });
    this.removePlayer(parsed.playerId);
    if (target) {
      target.send(ServerMessage.Kicked, {});
      target.leave();
    }
  }

  private onTransferVip(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const parsed = this.parseOrReport(client, parseTransferVip(payload));
    if (!sender || !parsed) return;
    if (this.reportCheck(client, checkTransferVip(sender, this.phase))) return;
    const target = this.findPlayer(parsed.playerId);
    if (!target || target.isBot || !target.connected || target.isVip) {
      return this.sendError(client, ErrorCode.InvalidInput);
    }
    for (const player of this.players) player.isVip = player.id === target.id;
    logRoom(this.code, "vip", { player: target.id });
    this.scheduleFlush();
  }

  private onGameInput(client: PartyClient, payload: unknown): void {
    const parsed = this.parseOrReport(client, parseGameInput(payload));
    if (!parsed) return;
    const player = this.playerOf(client);
    const session = this.session;
    const isParticipant = !!player && !!session && session.isParticipant(player.id);
    if (this.reportCheck(client, checkGameInput(isParticipant, this.phase))) return;
    if (!player || !session) return;
    if (!session.handleInput(player.id, parsed.input)) {
      this.sendError(client, ErrorCode.InvalidInput);
    }
  }

  private onHostGameInput(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const parsed = this.parseOrReport(client, parseGameInput(payload));
    if (!sender || !parsed) return;
    if (this.reportCheck(client, checkHostGameInput(sender, this.phase))) return;
    if (!this.session?.handleHostInput(parsed.input)) {
      this.sendError(client, ErrorCode.InvalidInput);
    }
  }

  private onUpdateProfile(client: PartyClient, payload: unknown): void {
    const sender = this.senderOf(client);
    const player = this.playerOf(client);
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
      this.scoreboardAt = ms === null ? null : this.timers.now() + ms;
    },
    finish: (scores) => this.finishGame(scores),
    fault: (error, where) => this.abortGame(error, where),
  };

  private finishGame(scores: GameScores): void {
    if (this.phase !== "playing") return;
    // Bots that sat this game out (not in `scores`) stay off the scoreboard.
    const ranked = this.players.filter((p) => !p.isBot || Object.hasOwn(scores, p.id));
    const entries = buildScoreEntries(ranked, roomPoints(scores));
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
    this.closeTutorial();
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
      tutorial: this.tutorialInfo(),
    };
    const session = this.session;
    const gameId = session?.game.id ?? "";

    if (this.isHost(client)) {
      const view = session ? session.hostView() : undefined;
      if (session && this.session !== session) return this.buildSnapshotFor(client);
      return buildHostSnapshot(source, session ? { id: gameId, view } : null);
    }
    const player = this.playerOf(client);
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
    const player = this.playerOf(client);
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
