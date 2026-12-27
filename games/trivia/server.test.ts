/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import type { GamePlayer } from "@party-games/game-sdk";
import { createTestRoom, makePlayer, type TestRoom } from "@party-games/game-sdk/testing";
import { describe, expect, it, vi } from "vitest";
import {
  AUTO_LEADERBOARD_MS,
  AUTO_REVEAL_MS,
  AUTO_ROUND_INTRO_MS,
  AUTO_ROUND_RANKING_MS,
  MAX_ERRORS_SHOWN, PLACE_POINTS, QUIZ_MAX_BYTES, READING_MS } from "./constants";
import game, { parseInput, type State } from "./server";
import type { HostInput, HostView, OptionIndex, PlayerView, Quiz, QuizParseResult } from "./types";

// Parser falso (o real tem os testes dele e um teste de integração em integration.test.ts):
// o "arquivo" é o JSON do quiz; qualquer outra coisa devolve um erro por linha.
vi.mock("./parser", () => ({
  parseQuiz(text: string): QuizParseResult {
    if (text.startsWith("{")) return { ok: true, quiz: JSON.parse(text) as Quiz };
    return {
      ok: false,
      errors: text.split("\n").map((_, i) => ({ line: i + 1, message: "linha ruim" })),
    };
  },
  buildPreview(quiz: Quiz) {
    const rounds = quiz.rounds.map((r) => ({ name: r.name, questions: r.questions.length }));
    return {
      title: quiz.title,
      rounds,
      questionCount: rounds.reduce((sum, r) => sum + r.questions, 0),
      estimatedMs: 1,
    };
  },
}));

/** `variant` muda só o que é segredo: a opção correta e a explicação. */
function makeQuiz(variant: (question: number) => number = () => 0): Quiz {
  const question = (n: number) => ({
    text: `Pergunta ${n}`,
    options: [`op${n}A`, `op${n}B`, `op${n}C`, `op${n}D`] as [string, string, string, string],
    correct: (variant(n) % 4) as OptionIndex,
    explanation: `segredo-${n}-${variant(n)}`,
    seconds: 20,
    points: 1000,
  });
  return {
    title: "Teste",
    shuffleQuestions: false,
    shuffleOptions: false,
    rounds: [
      { name: "Um", questions: [question(1), question(2)] },
      { name: "Dois", questions: [question(3)] },
    ],
  };
}

type Room = TestRoom<State>;

const players = () => [makePlayer("a"), makePlayer("b"), makePlayer("c")];

function setup(initial: GamePlayer[] = players(), quiz: Quiz = makeQuiz()): Room {
  const room = createTestRoom(game, initial);
  game.onStart(room);
  tv(room, { type: "load", text: JSON.stringify(quiz) });
  return room;
}

function tv(room: Room, input: HostInput): void {
  const parsed = parseInput(input);
  expect(parsed).not.toBeNull();
  game.onHostInput!(room, parsed!);
}

const step = (room: Room): number => room.state.step;
const next = (room: Room): void => tv(room, { type: "advance", step: step(room) });
const skip = (room: Room): void => tv(room, { type: "skip", step: step(room) });

function answer(room: Room, id: string, option: OptionIndex, at = step(room)): void {
  game.onInput(room, room.getPlayer(id) ?? makePlayer(id), { type: "answer", step: at, option });
}

/** Começa e vai até `answering` da primeira pergunta. */
function toAnswering(room: Room): void {
  tv(room, { type: "start" });
  next(room);
  room.advance(READING_MS);
}

function host<P extends HostView["phase"]>(room: Room, phase: P): Extract<HostView, { phase: P }> {
  const view = game.getHostView(room);
  expect(view.phase).toBe(phase);
  return view as Extract<HostView, { phase: P }>;
}

function phone<P extends PlayerView["phase"]>(
  room: Room,
  id: string,
  phase: P,
): Extract<PlayerView, { phase: P }> {
  const view = game.getPlayerView(room, room.getPlayer(id) ?? makePlayer(id));
  expect(view.phase).toBe(phase);
  return view as Extract<PlayerView, { phase: P }>;
}

/** Tudo o que sai do servidor agora: a TV, cada celular (e um curioso) e os eventos. */
function everything(room: Room): string {
  const phones = [...room.players, makePlayer("visitante")];
  return JSON.stringify([
    game.getHostView(room),
    phones.map((p) => game.getPlayerView(room, p)),
    room.events,
  ]);
}

const patch = (room: Room, id: string, changes: Partial<GamePlayer>): GamePlayer => {
  room.setPlayers(room.players.map((p) => (p.id === id ? { ...p, ...changes } : p)));
  return room.getPlayer(id)!;
};

function drop(room: Room, id: string): void {
  game.onPlayerLeave(room, patch(room, id, { connected: false }), "disconnected");
}

function leave(room: Room, id: string): void {
  const player = room.getPlayer(id)!;
  room.setPlayers(room.players.filter((p) => p.id !== id));
  game.onPlayerLeave(room, { ...player, connected: false }, "left");
}

describe("parseInput", () => {
  it("valida estritamente", () => {
    expect(parseInput({ type: "answer", step: 3, option: 0 })).toEqual({
      type: "answer",
      step: 3,
      option: 0,
    });
    for (const bad of [
      null,
      "answer",
      { type: "nope" },
      { type: "answer", step: 3, option: 4 },
      { type: "answer", step: 3, option: "1" },
      { type: "answer", step: 3.5, option: 1 },
      { type: "answer", step: -1, option: 1 },
      { type: "answer", step: Infinity, option: 1 },
      { type: "advance" },
      { type: "skip", step: NaN },
      { type: "load", text: 3 },
      { type: "load", text: "x".repeat(QUIZ_MAX_BYTES + 1) },
    ]) {
      expect(parseInput(bad)).toBeNull();
    }
    expect(parseInput({ type: "load", text: "x".repeat(QUIZ_MAX_BYTES) })).not.toBeNull();
    expect(parseInput({ type: "close", extra: 1 })).toEqual({ type: "close" });
  });
});

describe("setup", () => {
  it("mostra prévia, erros limitados e permite limpar; load só no setup", () => {
    const room = setup();
    expect(host(room, "setup")).toMatchObject({
      quiz: { title: "Teste", questionCount: 3 },
      errors: [],
      errorTotal: 0,
    });
    expect(phone(room, "a", "setup").quizTitle).toBe("Teste");
    tv(room, { type: "load", text: "x\n".repeat(MAX_ERRORS_SHOWN + 49) });
    const rejected = host(room, "setup");
    expect(rejected.quiz).toBeNull();
    expect(rejected.errors).toHaveLength(MAX_ERRORS_SHOWN);
    expect(rejected.errorTotal).toBe(MAX_ERRORS_SHOWN + 50);
    expect(room.events).toEqual([{ type: "quiz_loaded" }, { type: "quiz_rejected" }]);
    tv(room, { type: "start" });
    expect(room.state.phase).toBe("setup");
    tv(room, { type: "clear" });
    expect(host(room, "setup").errorTotal).toBe(0);
    tv(room, { type: "load", text: JSON.stringify(makeQuiz()) });
    tv(room, { type: "start" });
    tv(room, { type: "load", text: "x" });
    expect(room.state.phase).toBe("round_intro");
    expect(room.state.quiz).not.toBeNull();
  });

  it("celular não controla a partida e a TV não responde", () => {
    const room = setup();
    for (const input of [{ type: "start" }, { type: "load", text: "x" }] as const) {
      game.onInput(room, room.getPlayer("a")!, input);
    }
    expect(room.state.phase).toBe("setup");
    expect(room.state.quiz).not.toBeNull();
    toAnswering(room);
    game.onHostInput!(room, { type: "answer", step: step(room), option: 0 });
    expect(room.state.answers).toEqual({});
  });
});

describe("partida", () => {
  it("vai do setup ao endGame com 3 celulares", () => {
    const room = setup();
    tv(room, { type: "start" });
    expect(host(room, "round_intro")).toMatchObject({
      roundName: "Um",
      round: 1,
      totalRounds: 2,
      questionsInRound: 2,
    });
    next(room);
    expect(host(room, "reading")).toMatchObject({
      remainingMs: READING_MS,
      text: "Pergunta 1",
    });
    expect(phone(room, "a", "reading").canPlay).toBe(true);
    room.advance(READING_MS);
    expect(host(room, "answering")).toMatchObject({ expected: 3, answeredIds: [] });
    room.advance(5_000);
    answer(room, "a", 0);
    answer(room, "a", 1); // sem troca
    expect(phone(room, "a", "answering").myAnswer).toBe(0);
    expect(phone(room, "b", "answering").myAnswer).toBeNull();
    expect(host(room, "answering").answeredIds).toEqual(["a"]);
    room.advance(5_000);
    answer(room, "b", 0);
    answer(room, "c", 3); // o último: encerra antes do tempo
    expect(host(room, "reveal")).toMatchObject({
      correct: 0,
      counts: [2, 0, 0, 1],
      noAnswer: 0,
      explanation: "segredo-1-0",
    });
    expect(phone(room, "a", "reveal")).toMatchObject({
      gained: 875,
      myAnswer: 0,
      me: { rank: 1, points: 875, correct: 1, totalPlayers: 3 },
    });
    expect(phone(room, "c", "reveal")).toMatchObject({ gained: 0, me: { rank: 3 } });

    next(room);
    expect(host(room, "leaderboard").ranking.map((e) => e.playerId)).toEqual(["a", "b", "c"]);
    next(room);
    expect(host(room, "reading").questionInRound).toBe(2);
    expect(phone(room, "a", "reading").me?.points).toBe(875);
    expect(room.state.stats.a?.gained).toBe(0);
    room.advance(READING_MS + 20_000); // ninguém responde
    expect(host(room, "reveal").noAnswer).toBe(3);
    next(room);
    expect(host(room, "round_ranking").ranking).toHaveLength(3);
    next(room);
    expect(host(room, "round_intro").roundName).toBe("Dois");
    next(room);
    room.advance(READING_MS);
    answer(room, "c", 0);
    room.advance(20_000);
    next(room);
    expect(host(room, "final")).toMatchObject({ questionsPlayed: 3, quizTitle: "Teste" });
    expect(host(room, "final").ranking.map((e) => e.playerId)).toEqual(["c", "a", "b"]);
    expect(room.announcedEndMs).toBeNull();
    expect(room.endedWith).toBeNull();
    tv(room, { type: "close" });
    expect(room.endedWith).toEqual({ c: PLACE_POINTS[0], a: PLACE_POINTS[1], b: PLACE_POINTS[2] });
    tv(room, { type: "close" }); // o TestRoom estoura se endGame for chamado de novo
  });

  it("soma o placar da sala entre replay e novo quiz", () => {
    const room = setup();
    const playOnce = () => {
      room.advance(0);
      next(room);
      room.advance(READING_MS);
      answer(room, "a", 0);
      tv(room, { type: "skip", step: step(room) - 1 }); // toque velho: ignorado
      room.advance(20_000);
      tv(room, { type: "finish" });
    };
    tv(room, { type: "start" });
    playOnce();
    tv(room, { type: "replay" });
    expect(host(room, "round_intro").round).toBe(1);
    expect(phone(room, "a", "round_intro").me?.points).toBe(0);
    playOnce();
    tv(room, { type: "new_quiz" });
    expect(host(room, "setup").quiz).toBeNull();
    tv(room, { type: "load", text: JSON.stringify(makeQuiz()) });
    tv(room, { type: "start" });
    tv(room, { type: "finish" }); // sem pergunta jogada
    expect(host(room, "final").questionsPlayed).toBe(0);
    tv(room, { type: "close" });
    expect(room.endedWith).toEqual({ a: 2 * PLACE_POINTS[0]!, b: 0, c: 0 });
  });

  it("advance com step velho não pula duas telas e skip não pontua", () => {
    const room = setup();
    tv(room, { type: "start" });
    const intro = step(room);
    next(room);
    tv(room, { type: "advance", step: intro });
    expect(room.state.phase).toBe("reading");
    skip(room);
    expect(host(room, "reading").questionInRound).toBe(2);
    room.advance(READING_MS);
    answer(room, "a", 0);
    skip(room);
    expect(host(room, "round_ranking").ranking.every((e) => e.points === 0)).toBe(true);
    next(room);
    next(room);
    skip(room);
    expect(host(room, "final").questionsPlayed).toBe(0);
  });
});

describe("respostas", () => {
  it("ignora fora de hora, step errado, pausa, prazo e quem não joga", () => {
    const room = setup();
    tv(room, { type: "start" });
    answer(room, "a", 0);
    next(room);
    answer(room, "a", 0);
    room.advance(READING_MS);
    answer(room, "a", 0, step(room) - 1);
    answer(room, "intruso", 0);
    room.setPlayers([...room.players, makePlayer("d")]); // entrou no meio da pergunta
    answer(room, "d", 0);
    expect(phone(room, "d", "answering").canPlay).toBe(false);
    tv(room, { type: "pause" });
    answer(room, "a", 0);
    expect(room.state.answers).toEqual({});
    tv(room, { type: "resume" });
    room.state.deadline = room.now() - 1;
    answer(room, "a", 0);
    expect(room.state.answers).toEqual({});
  });

  it("quem entra no meio joga a partir da próxima pergunta", () => {
    const room = setup();
    toAnswering(room);
    const late = makePlayer("d");
    room.setPlayers([...room.players, late]);
    game.onPlayerJoin(room, late);
    expect(phone(room, "d", "answering").me).toMatchObject({ points: 0, totalPlayers: 4 });
    skip(room);
    expect(phone(room, "d", "reading").canPlay).toBe(true);
    room.advance(READING_MS);
    expect(host(room, "answering").expected).toBe(4);
  });

  it("encerra quando o último que faltava cai, mas espera o tempo sem ninguém conectado", () => {
    const room = setup();
    toAnswering(room);
    answer(room, "a", 0);
    answer(room, "b", 0);
    drop(room, "c");
    expect(room.state.phase).toBe("reveal");

    const empty = setup();
    toAnswering(empty);
    for (const id of ["a", "b", "c"]) drop(empty, id);
    expect(host(empty, "answering").expected).toBe(0);
    empty.advance(20_000);
    expect(empty.state.phase).toBe("reveal");
  });

  it("quem sai de vez some do ranking e a partida não trava sem humanos", () => {
    const room = setup();
    toAnswering(room);
    answer(room, "a", 0);
    leave(room, "a");
    expect(room.state.phase).toBe("answering");
    leave(room, "b");
    leave(room, "c");
    room.advance(20_000);
    expect(host(room, "reveal").counts).toEqual([0, 0, 0, 0]);
    tv(room, { type: "finish" });
    expect(host(room, "final").ranking).toEqual([]);
    tv(room, { type: "close" });
    expect(room.endedWith).toEqual({});
  });
});

describe("pausa", () => {
  it("congela o tempo e não conta a pausa na resposta", () => {
    const room = setup();
    tv(room, { type: "start" });
    next(room);
    room.advance(1_000);
    tv(room, { type: "pause" });
    room.advance(60_000);
    expect(host(room, "reading")).toMatchObject({
      paused: "host",
      remainingMs: READING_MS - 1_000,
    });
    tv(room, { type: "resume" });
    room.advance(READING_MS - 1_000);
    room.advance(2_000);
    tv(room, { type: "pause" });
    room.advance(60_000);
    expect(phone(room, "a", "answering")).toMatchObject({ paused: "host", remainingMs: 18_000 });
    tv(room, { type: "resume" });
    room.advance(3_000);
    answer(room, "a", 0); // 5 s de resposta
    room.advance(15_000);
    expect(room.state.stats.a?.points).toBe(875);
  });

  it("queda da TV pausa até Continuar, sem sobrescrever a pausa manual", () => {
    const room = setup();
    toAnswering(room);
    game.onHostConnection!(room, false);
    game.onHostConnection!(room, true);
    room.advance(60_000);
    expect(host(room, "answering").paused).toBe("host_away");
    tv(room, { type: "resume" });
    tv(room, { type: "pause" });
    game.onHostConnection!(room, false);
    expect(host(room, "answering").paused).toBe("host");
  });

  it("ao continuar, encerra se quem faltava caiu durante a pausa", () => {
    const room = setup();
    toAnswering(room);
    answer(room, "a", 0);
    answer(room, "b", 0);
    tv(room, { type: "pause" });
    drop(room, "c");
    expect(room.state.phase).toBe("answering");
    tv(room, { type: "resume" });
    expect(room.state.phase).toBe("reveal");
  });
});

describe("avanço automático", () => {
  const HOUR = 3_600_000;

  it("vem ligado e leva do começo ao pódio sem a TV tocar em nada", () => {
    const room = setup();
    expect(host(room, "setup").auto).toBe(true);
    tv(room, { type: "start" });
    expect(host(room, "round_intro").autoInMs).toBe(AUTO_ROUND_INTRO_MS);
    room.advance(AUTO_ROUND_INTRO_MS);
    host(room, "reading");
    room.advance(READING_MS);
    for (const id of ["a", "b", "c"]) answer(room, id, 0);
    // A explicação dá tempo a mais para ler.
    const wait = host(room, "reveal").autoInMs!;
    expect(wait).toBeGreaterThan(AUTO_REVEAL_MS);
    room.advance(wait - 1);
    host(room, "reveal");
    room.advance(1);
    host(room, "leaderboard");
    room.advance(AUTO_LEADERBOARD_MS);
    expect(host(room, "reading").questionInRound).toBe(2);
    room.advance(READING_MS + 20_000);
    room.advance(host(room, "reveal").autoInMs!);
    host(room, "round_ranking");
    room.advance(AUTO_ROUND_RANKING_MS);
    expect(host(room, "round_intro").round).toBe(2);
    room.advance(AUTO_ROUND_INTRO_MS);
    room.advance(READING_MS + 20_000);
    room.advance(host(room, "reveal").autoInMs!);
    host(room, "final");
    room.advance(HOUR);
    host(room, "final");
  });

  it("desligado espera o Continuar; religar recomeça a contagem", () => {
    const room = setup();
    tv(room, { type: "auto", on: false });
    tv(room, { type: "start" });
    room.advance(HOUR);
    expect(host(room, "round_intro")).toMatchObject({ auto: false, autoInMs: null });
    tv(room, { type: "auto", on: true });
    room.advance(AUTO_ROUND_INTRO_MS - 1);
    host(room, "round_intro");
    tv(room, { type: "auto", on: false });
    room.advance(HOUR);
    host(room, "round_intro");
  });

  it("mexer no botão não altera o tempo da pergunta", () => {
    const room = setup();
    toAnswering(room);
    room.advance(5_000);
    tv(room, { type: "auto", on: false });
    expect(host(room, "answering").remainingMs).toBe(15_000);
    room.advance(15_000);
    expect(host(room, "reveal").autoInMs).toBeNull();
  });

  it("Continuar adianta e o relógio velho não pula a tela seguinte", () => {
    const room = setup();
    tv(room, { type: "start" });
    room.advance(AUTO_ROUND_INTRO_MS - 1);
    next(room);
    room.advance(1);
    host(room, "reading");
  });

  it("não avança com a TV fora do ar", () => {
    const room = setup();
    tv(room, { type: "start" });
    game.onHostConnection!(room, false);
    room.advance(HOUR);
    host(room, "round_intro");
    game.onHostConnection!(room, true);
    room.advance(AUTO_ROUND_INTRO_MS);
    host(room, "reading");
  });

  it("recusa valor que não seja sim ou não", () => {
    expect(parseInput({ type: "auto", on: true })).toEqual({ type: "auto", on: true });
    expect(parseInput({ type: "auto", on: 1 })).toBeNull();
    expect(parseInput({ type: "auto" })).toBeNull();
  });
});

describe("segredo", () => {
  /** Roteiro: passa por todas as telas até o `reveal` da pergunta `until`, gravando o que sai. */
  function transcript(quiz: Quiz, until: number): { before: string[]; atReveal: string } {
    const room = setup(players(), quiz);
    const before: string[] = [];
    const record = () => before.push(everything(room));
    record(); // setup com o quiz carregado
    tv(room, { type: "start" });
    for (let question = 1; ; question++) {
      if (room.state.phase === "round_intro") {
        record();
        next(room);
      }
      record(); // reading
      room.advance(READING_MS);
      record(); // answering
      answer(room, "a", 0);
      answer(room, "b", 1);
      record();
      tv(room, { type: "pause" });
      record();
      tv(room, { type: "resume" });
      if (question === until) {
        answer(room, "c", 2);
        return { before, atReveal: everything(room) };
      }
      room.advance(20_000);
      record(); // reveal das anteriores
      next(room);
      record(); // leaderboard ou round_ranking
      if (room.state.phase !== "final") next(room);
    }
  }

  it.each([1, 2, 3])("nada sobre a resposta da pergunta %i sai antes do reveal", (until) => {
    // Os dois quizzes só diferem na resposta e na explicação desta pergunta em diante.
    const one = transcript(makeQuiz(), until);
    const other = transcript(
      makeQuiz((n) => (n >= until ? 1 : 0)),
      until,
    );
    expect(other.before).toEqual(one.before);
    expect(other.atReveal).not.toEqual(one.atReveal);
    expect(one.before.join()).not.toContain(`segredo-${until}-`);
    expect(one.atReveal).toContain(`segredo-${until}-0`);
  });

  it("opções não saem no setup, na abertura nem na leitura", () => {
    const room = setup();
    const quiet = () => expect(everything(room)).not.toMatch(/op\d|segredo|"counts"/);
    quiet();
    tv(room, { type: "start" });
    quiet();
    next(room);
    quiet();
  });

  it("um celular nunca vê a resposta de outro, e a TV só vê quem respondeu", () => {
    const run = (option: OptionIndex) => {
      const room = setup();
      toAnswering(room);
      answer(room, "a", option);
      return JSON.stringify([
        game.getHostView(room),
        game.getPlayerView(room, room.getPlayer("b")!),
        room.events,
      ]);
    };
    expect(run(1)).toBe(run(3));
  });

  it("eventos não levam dados", () => {
    const room = setup();
    toAnswering(room);
    answer(room, "a", 0);
    room.advance(20_000);
    for (const event of room.events) expect(Object.keys(event as object)).toEqual(["type"]);
  });
});
