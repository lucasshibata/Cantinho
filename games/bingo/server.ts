import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { FINAL_MS } from "./constants";
import {
  applyControl,
  applyPlayer,
  createInitialState,
  draw,
  finalScores,
  isControlInput,
  nextAutoDrawAt,
  parseInput,
  pruneChecks,
  type Actor,
  type State,
} from "./rules";
import { buildHostView, buildPlayerView } from "./views";
import type { GameEvent, HostView, Input, PlayerView } from "./types";

export type { HostView, Input, PlayerView } from "./types";

/*
 * Bingo de 75 bolinhas: o servidor é o globo (sorteia, confere e guarda a ordem). Este arquivo
 * só liga o motor puro (`rules.ts`) à sala: temporizadores do automático, das conferências
 * "Ainda não!" e da tela final.
 */

type BingoRoom = Room<State>;

/** Temporizadores fora do estado (não são dados do jogo). */
interface Timers {
  auto: Cancel | null;
  checks: Cancel | null;
  final: Cancel | null;
}
const timers = new WeakMap<State, Timers>();

function timersOf(state: State): Timers {
  let t = timers.get(state);
  if (!t) {
    t = { auto: null, checks: null, final: null };
    timers.set(state, t);
  }
  return t;
}

const ctx = (room: BingoRoom) => ({ now: room.now(), random: () => room.random() });

function emitAll(room: BingoRoom, events: GameEvent[]): void {
  for (const event of events) room.emit(event);
}

/** (Re)agenda o próximo sorteio automático, a partir do estado. */
function refreshAuto(room: BingoRoom): void {
  const t = timersOf(room.state);
  t.auto?.();
  t.auto = null;
  const at = nextAutoDrawAt(room.state);
  if (at === null) return;
  t.auto = room.schedule(Math.max(0, at - room.now()), () => {
    t.auto = null;
    emitAll(room, draw(room.state, ctx(room)));
    refreshAuto(room);
  });
}

/**
 * (Re)agenda a saída dos "Ainda não!" da tela, do que vence primeiro. Reagenda depois de cada
 * disparo: pode haver outro aviso esperando, e o temporizador real pode disparar uma fração de ms
 * antes da hora (sem isso o aviso ficava preso na TV).
 */
function refreshCheckExpiry(room: BingoRoom): void {
  const t = timersOf(room.state);
  t.checks?.();
  t.checks = null;
  const next = room.state.checks
    .map((c) => c.expiresAt)
    .filter((at): at is number => at !== null)
    .sort((a, b) => a - b)[0];
  if (next === undefined) return;
  t.checks = room.schedule(Math.max(1, Math.ceil(next - room.now())), () => {
    t.checks = null;
    pruneChecks(room.state, room.now());
    refreshCheckExpiry(room);
  });
}

function startFinal(room: BingoRoom): void {
  const t = timersOf(room.state);
  if (t.final) return;
  room.announceEnd(FINAL_MS);
  t.final = room.schedule(FINAL_MS, () => {
    const s = room.state;
    if (s.ended) return;
    s.ended = true;
    room.endGame(finalScores(s, room.players.map((p) => p.id)));
  });
}

/** Depois de qualquer ação: eventos, automático, conferências e fim. */
function settle(room: BingoRoom, events: GameEvent[]): void {
  emitAll(room, events);
  refreshAuto(room);
  refreshCheckExpiry(room);
  if (room.state.phase === "final") startFinal(room);
}

function handle(room: BingoRoom, actor: Actor, input: Input): void {
  const s = room.state;
  if (isControlInput(input)) {
    settle(room, applyControl(s, actor, input, ctx(room)));
    return;
  }
  if (actor.kind !== "player") return;
  settle(room, applyPlayer(s, actor.id, input, ctx(room)));
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "bingo",
  name: "Bingo",
  description:
    "O site é o globo: sorteia as 75 bolinhas, fala em voz alta e confere as cartelas, no celular ou no papel.",
  minPlayers: 1,
  maxPlayers: 12,
  hasTutorial: true,

  createState(players, random) {
    return createInitialState(
      players.map((p) => p.id),
      random,
    );
  },

  parseInput,

  // Sem `soloPlayers`: bots só entram quando alguém os adiciona no lobby (uma família jogando
  // no papel com um celular só não ganha adversários-surpresa disputando os prêmios).
  decideBot: (room, bot) => decideBot(room.state, bot.id, room.now(), () => room.random()),

  onStart() {
    // Começa na escolha do modo de vitória; o sorteio só anda com "Começar".
  },

  onPlayerJoin() {
    // Nada a fazer: a cartela e as marcações já estão no estado.
  },

  onPlayerLeave() {
    // Ninguém espera por ninguém no bingo: o globo segue com a TV.
  },

  onInput(room, player, input) {
    handle(room, { kind: "player", id: player.id, isVip: player.isVip }, input);
  },

  onHostInput(room, input) {
    handle(room, { kind: "host" }, input);
  },

  getHostView(room) {
    return buildHostView(
      room.state,
      room.players.map((p) => p.id),
    );
  },

  getPlayerView(room, player) {
    const isParticipant = room.players.some((p) => p.id === player.id);
    return buildPlayerView(room.state, player, isParticipant, room.now());
  },
});
