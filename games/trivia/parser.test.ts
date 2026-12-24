import { describe, expect, it } from "vitest";
import { QUIZ_MAX_BYTES } from "./constants";
import { buildPreview, parseQuiz } from "./parser";
import { QUIZ_TEMPLATE, QUIZ_TEMPLATE_FILENAME } from "./template";
import type { Quiz, QuizError } from "./types";

const SPEC_EXAMPLE = `# Linhas que começam com # são comentários e são ignoradas
TITULO: Noite de Trívia
TEMPO: 20
PONTOS: 1000

RODADA: Geografia

P: Qual é a capital da Austrália?
A) Sydney
B) Melbourne
C) Camberra
D) Perth
RESPOSTA: C
EXPLICACAO: Camberra foi escolhida como meio-termo entre Sydney e Melbourne.

RODADA: Ciências
TEMPO: 15

P: Qual é o símbolo químico do ouro?
A) Ag
B) Au
C) Fe
D) Pb
RESPOSTA: B
PONTOS: 2000
`;

const QUESTION = ["P: Pergunta?", "A) um", "B) dois", "C) três", "D) quatro", "RESPOSTA: A"];

function file(...lines: string[]): string {
  return lines.join("\n");
}

function quizOf(text: string): Quiz {
  const result = parseQuiz(text);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.quiz;
}

function errorsOf(text: string): QuizError[] {
  const result = parseQuiz(text);
  if (result.ok) throw new Error("esperava erros");
  return result.errors;
}

const linesOf = (text: string) => errorsOf(text).map((e) => e.line);

describe("arquivos válidos", () => {
  it("lê o exemplo da especificação", () => {
    const quiz = quizOf(SPEC_EXAMPLE);
    expect(quiz.title).toBe("Noite de Trívia");
    expect(quiz.shuffleQuestions).toBe(false);
    expect(quiz.shuffleOptions).toBe(false);
    expect(quiz.rounds.map((r) => [r.name, r.questions.length])).toEqual([
      ["Geografia", 1],
      ["Ciências", 1],
    ]);
    const [first, second] = quiz.rounds.map((r) => r.questions[0]);
    expect(first).toEqual({
      text: "Qual é a capital da Austrália?",
      options: ["Sydney", "Melbourne", "Camberra", "Perth"],
      correct: 2,
      explanation: "Camberra foi escolhida como meio-termo entre Sydney e Melbourne.",
      seconds: 20,
      points: 1000,
    });
    expect(second).toMatchObject({ seconds: 15, points: 2000, correct: 1, explanation: null });
  });

  it("lê o modelo para download", () => {
    const quiz = quizOf(QUIZ_TEMPLATE);
    expect(QUIZ_TEMPLATE_FILENAME).toBe("modelo-quiz.txt");
    expect(quiz.shuffleOptions).toBe(true);
    expect(quiz.rounds.map((r) => r.questions.length)).toEqual([3, 3]);
    expect(quiz.rounds[1]?.questions.map((q) => [q.seconds, q.points])).toEqual([
      [15, 1000],
      [15, 1000],
      [30, 2000],
    ]);
  });

  it("aceita BOM com quebras CRLF ou CR", () => {
    for (const eol of ["\r\n", "\r"]) {
      expect(quizOf("\uFEFF" + SPEC_EXAMPLE.replaceAll("\n", eol))).toEqual(quizOf(SPEC_EXAMPLE));
    }
  });

  it("aceita campos com maiúsculas, acentos e espaços variados", () => {
    const quiz = quizOf(
      file(
        "  título :  Meu quiz ",
        "Embaralhar_Perguntas: sim",
        "EMBARALHAR_OPÇÕES: Não",
        "rodada: Um",
        "p : Pergunta?",
        "a ) um",
        "B)dois",
        "c) três",
        "d) quatro",
        "Resposta: d",
        "EXPLICAÇÃO: porque sim",
      ),
    );
    expect(quiz).toMatchObject({
      title: "Meu quiz",
      shuffleQuestions: true,
      shuffleOptions: false,
    });
    expect(quiz.rounds[0]?.questions[0]).toMatchObject({ correct: 3, explanation: "porque sim" });
  });

  it("separa o campo só no primeiro dois-pontos e normaliza em NFC", () => {
    const quiz = quizOf(
      file(
        "TITULO: Quiz: a volta",
        "P: Que horas: 10:30?",
        "A) 1:1",
        ...QUESTION.slice(2),
        "EXPLICACAO: Cafe\u0301: sim",
      ),
    );
    expect(quiz.title).toBe("Quiz: a volta");
    expect(quiz.rounds[0]?.questions[0]).toMatchObject({
      text: "Que horas: 10:30?",
      explanation: "Café: sim",
    });
    expect(quiz.rounds[0]?.questions[0]?.options[0]).toBe("1:1");
  });

  it("usa os padrões e a rodada padrão", () => {
    const quiz = quizOf(file("TITULO: x", ...QUESTION, "RODADA: Outra", ...QUESTION));
    expect(quiz.rounds.map((r) => r.name)).toEqual(["Rodada 1", "Outra"]);
    expect(quiz.rounds[0]?.questions[0]).toMatchObject({ seconds: 20, points: 1000 });
  });

  it("aplica o escopo mais específico de TEMPO e PONTOS", () => {
    const quiz = quizOf(
      file(
        "TITULO: x",
        "TEMPO: 30",
        "PONTOS: 500",
        "RODADA: a",
        "TEMPO: 10",
        ...QUESTION,
        "TEMPO: 120",
        "PONTOS: 0",
        ...QUESTION,
        "RODADA: b",
        "PONTOS: 10000",
        ...QUESTION,
      ),
    );
    const values = quiz.rounds.flatMap((r) => r.questions.map((q) => [q.seconds, q.points]));
    expect(values).toEqual([
      [120, 0],
      [10, 500],
      [30, 10000],
    ]);
  });

  it("aceita opções em qualquer ordem e os tamanhos no limite", () => {
    const quiz = quizOf(
      file(
        "TITULO: x",
        `P: ${"é".repeat(200)}`,
        "D) quatro",
        `B) ${"😀".repeat(80)}`,
        "C) três",
        "A) um",
        "RESPOSTA: D",
      ),
    );
    expect(quiz.rounds[0]?.questions[0]?.options[3]).toBe("quatro");
  });

  it("trata HTML como texto puro", () => {
    const quiz = quizOf(
      file("TITULO: <b>x</b>", "P: <script>alert(1)</script> & cia", ...QUESTION.slice(1)),
    );
    expect(quiz.title).toBe("<b>x</b>");
    expect(quiz.rounds[0]?.questions[0]?.text).toBe("<script>alert(1)</script> & cia");
  });
});

describe("erros", () => {
  it("junta todos os erros, em ordem de linha", () => {
    const text = file(
      "P: Qual é a capital da Austrália?", // 1
      "A) Sydney",
      "B) Melbourne",
      "C) Camberra",
      "RESPOSTA: E", // 5
      "TEMPO: 3",
      "isto não é um campo", // 7
      "RODADA: vazia",
      "RODADA: b", // 9
      "PONTOS: 1,5",
      "P: Outra", // 11
      "A) igual",
      "B) igual", // 13
      `C) ${"x".repeat(81)}`,
      "D) d",
    );
    expect(linesOf(text)).toEqual([1, 1, 5, 6, 7, 8, 10, 11, 13, 14]);
    const messages = errorsOf(text).map((e) => e.message);
    expect(messages).toContain('a pergunta "Qual é a capital da Austrália?" não tem a opção D.');
    expect(messages.some((m) => /título/.test(m))).toBe(true);
    expect(messages.some((m) => /Linha \d/.test(m))).toBe(false);
  });

  it("recorta o texto citado e junta as opções que faltam", () => {
    const [error] = errorsOf(
      file("TITULO: x", `P: ${"palavra ".repeat(20)}`, "A) um", "B) dois", "RESPOSTA: A"),
    );
    expect(error?.line).toBe(2);
    expect(error?.message).toContain("…");
    expect(error?.message).toContain("não tem as opções C e D.");
    expect(error?.message.length).toBeLessThan(100);
  });

  it.each([
    ["TEMPO", "4"],
    ["TEMPO", "121"],
    ["TEMPO", "10s"],
    ["TEMPO", ""],
    ["PONTOS", "-1"],
    ["PONTOS", "10001"],
    ["PONTOS", "1e3"],
  ])("recusa %s: %s com um erro só", (name, value) => {
    expect(linesOf(file("TITULO: x", `${name}: ${value}`, ...QUESTION))).toEqual([2]);
  });

  it("não gera cascata quando um valor é inválido", () => {
    expect(
      linesOf(file("TITULO: x", "P: q", `A) ${"x".repeat(81)}`, ...QUESTION.slice(2))),
    ).toEqual([3]);
    expect(linesOf(file("TITULO:", ...QUESTION))).toEqual([1]);
    expect(linesOf(file("TITULO: x", ...QUESTION.slice(0, 5), "RESPOSTA: C."))).toEqual([7]);
    expect(linesOf(file("TITULO: x", "EMBARALHAR_OPCOES: talvez", ...QUESTION))).toEqual([2]);
    expect(linesOf(file("TITULO: x", `P: ${"a".repeat(201)}`, ...QUESTION.slice(1)))).toEqual([2]);
  });

  it("recusa campos repetidos no mesmo escopo", () => {
    expect(linesOf(file("TITULO: x", "TITULO: y", ...QUESTION))).toEqual([2]);
    expect(linesOf(file("TITULO: x", "TEMPO: 10", "TEMPO: 10", ...QUESTION))).toEqual([3]);
    expect(linesOf(file("TITULO: x", ...QUESTION, "RESPOSTA: B"))).toEqual([8]);
    expect(linesOf(file("TITULO: x", ...QUESTION, "EXPLICACAO: a", "EXPLICACAO: b"))).toEqual([9]);
    expect(linesOf(file("TITULO: x", "P: q", "A) um", "A) outro", ...QUESTION.slice(2)))).toEqual([
      4,
    ]);
  });

  it("recusa campos do topo fora do topo, sem acusar também a falta deles", () => {
    expect(linesOf(file("RODADA: a", "TITULO: x", ...QUESTION))).toEqual([2]);
    expect(linesOf(file("TITULO: x", ...QUESTION, "EMBARALHAR_PERGUNTAS: SIM"))).toEqual([8]);
  });

  it("recusa opção depois da RESPOSTA com um erro claro", () => {
    const errors = errorsOf(
      file("TITULO: x", "P: q", "A) a", "B) b", "C) c", "RESPOSTA: A", "D) d"),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 7 });
    expect(errors[0]?.message).toContain("depois da RESPOSTA");
  });

  it("avisa uma vez só quando falta a linha P:", () => {
    const orphan = [...QUESTION.slice(1), "TEMPO: 10", "EXPLICACAO: z"];
    expect(linesOf(file("TITULO: x", ...QUESTION, "TEMPO: 9", ...orphan))).toEqual([9]);
    expect(linesOf(file("TITULO: x", "RODADA: a", ...orphan))).toEqual([3]);
    expect(linesOf(file("TITULO: x", ...orphan))).toEqual([2]);
  });

  it("exige título, perguntas e texto nos campos", () => {
    expect(errorsOf("")).toHaveLength(2);
    expect(linesOf(file("TITULO: x", "# nada"))).toEqual([1]);
    expect(linesOf(file("TITULO: x", "RODADA: a"))).toEqual([2]);
    expect(linesOf(file("TITULO: x", "RODADA:", ...QUESTION))).toEqual([2]);
    expect(linesOf(file("TITULO: x", "P:", "A)", ...QUESTION.slice(2), "EXPLICACAO:"))).toEqual([
      2, 3, 8,
    ]);
  });

  it("nunca repete na mensagem o conteúdo de uma linha que pode revelar a resposta", () => {
    for (const line of ["RESPOSTA = Camberra", "RESPOSTAS: Camberra", "RESPOSTA: Camberra"]) {
      const errors = errorsOf(file("TITULO: x", ...QUESTION.slice(0, 5), line));
      expect(errors.map((e) => e.message).join(" ")).not.toContain("Camberra");
    }
  });
});

describe("limites e desempenho", () => {
  it("recusa mais de 1 MB em bytes UTF-8 com um erro só", () => {
    for (const text of ["a".repeat(QUIZ_MAX_BYTES + 1), "é".repeat(QUIZ_MAX_BYTES / 2 + 1)]) {
      expect(linesOf(text)).toEqual([1]);
    }
    const padding =
      "#" + "a".repeat(QUIZ_MAX_BYTES - new TextEncoder().encode(SPEC_EXAMPLE).length - 1);
    expect(parseQuiz("\uFEFF" + SPEC_EXAMPLE + padding).ok).toBe(true);
  });

  it.each([
    ["linhas de lixo", "x\n".repeat(QUIZ_MAX_BYTES / 2)],
    ["uma linha só", "x".repeat(QUIZ_MAX_BYTES)],
    ["campo gigante", `P:${" a".repeat(QUIZ_MAX_BYTES / 2 - 1)}`],
    ["espaços antes dos dois-pontos", `T${" ".repeat(QUIZ_MAX_BYTES - 3)}x:`],
    ["opção com espaços", `A${" ".repeat(QUIZ_MAX_BYTES - 2)}x`],
    ["milhares de perguntas", "P: q\n".repeat(Math.floor(QUIZ_MAX_BYTES / 5))],
  ])("aguenta 1 MB: %s", (_name, text) => {
    const start = performance.now();
    expect(parseQuiz(text).ok).toBe(false);
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it("não lança para textos estranhos", () => {
    for (const text of [
      "\u0000\u0001",
      "::::",
      "\uD800",
      "A)",
      "):",
      "__proto__: 1",
      "constructor:",
      "\uFEFF\uFEFF",
    ]) {
      expect(() => parseQuiz(text)).not.toThrow();
    }
  });
});

describe("buildPreview", () => {
  it("resume sem perguntas nem respostas e estima a duração", () => {
    expect(buildPreview(quizOf(SPEC_EXAMPLE))).toEqual({
      title: "Noite de Trívia",
      rounds: [
        { name: "Geografia", questions: 1 },
        { name: "Ciências", questions: 1 },
      ],
      questionCount: 2,
      estimatedMs: 20_000 + 15_000 + 2 * (3_000 + 10_000) + 2 * 5_000,
    });
  });
});
