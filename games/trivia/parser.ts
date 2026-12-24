/*
 * Parser do arquivo de quiz (.txt). Função pura, linear no tamanho do texto e que
 * nunca lança. As mensagens não repetem o número da linha nem o conteúdo de linhas
 * não reconhecidas: a TV é visível a todos e uma linha errada pode conter a resposta.
 */
import {
  DEFAULT_POINTS,
  DEFAULT_ROUND_NAME,
  DEFAULT_SECONDS,
  ESTIMATED_BREAK_MS,
  ESTIMATED_ROUND_INTRO_MS,
  MAX_POINTS,
  MAX_SECONDS,
  MIN_POINTS,
  MIN_SECONDS,
  OPTION_LETTERS,
  OPTION_MAX_LENGTH,
  QUESTION_MAX_LENGTH,
  QUIZ_MAX_BYTES,
  READING_MS,
} from "./constants";
import type {
  OptionIndex,
  Quiz,
  QuizError,
  QuizParseResult,
  QuizPreview,
  QuizQuestion,
} from "./types";

const EXCERPT_LENGTH = 40;

const OPTION_LINE = /^([A-Da-d])\s*\)(.*)$/s;

type FieldName =
  | "TITULO"
  | "RODADA"
  | "P"
  | "RESPOSTA"
  | "EXPLICACAO"
  | "TEMPO"
  | "PONTOS"
  | "EMBARALHAR_PERGUNTAS"
  | "EMBARALHAR_OPCOES";

const FIELD_NAMES: ReadonlySet<string> = new Set<FieldName>([
  "TITULO",
  "RODADA",
  "P",
  "RESPOSTA",
  "EXPLICACAO",
  "TEMPO",
  "PONTOS",
  "EMBARALHAR_PERGUNTAS",
  "EMBARALHAR_OPCOES",
]);

/** TEMPO/PONTOS de um escopo. `*Seen` marca o campo mesmo quando o valor é inválido. */
interface Settings {
  seconds?: number;
  points?: number;
  secondsSeen?: boolean;
  pointsSeen?: boolean;
}

interface QuestionDraft {
  line: number;
  text: string;
  options: (string | null)[];
  /** null enquanto não há RESPOSTA válida. */
  correct: OptionIndex | null;
  answerSeen: boolean;
  explanationSeen: boolean;
  explanation: string | null;
  settings: Settings;
}

interface RoundDraft {
  line: number;
  name: string;
  settings: Settings;
  questions: QuestionDraft[];
  /** Já há um erro sobre linhas soltas nesta rodada: não acusar também "sem perguntas". */
  hadOrphan: boolean;
}

interface ParserState {
  errors: QuizError[];
  title: string;
  titleSeen: boolean;
  shuffleQuestions: boolean | null;
  shuffleOptions: boolean | null;
  shuffleSeen: Set<FieldName>;
  quizSettings: Settings;
  rounds: RoundDraft[];
  round: RoundDraft | null;
  question: QuestionDraft | null;
  /** true depois da primeira RODADA: ou P: (fim do topo do arquivo). */
  pastTop: boolean;
  /**
   * Bloco solto (falta a linha P:), já reportado uma vez. Guarda onde TEMPO/PONTOS
   * dele caem, para não virarem erros de campo repetido.
   */
  orphan: Settings | null;
}

function addError(state: ParserState, line: number, message: string): void {
  state.errors.push({ line, message });
}

/** Maiúsculas, sem acentos e sem espaços sobrando. */
function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
}

function fieldName(raw: string): FieldName | null {
  const trimmed = raw.trim();
  // Nenhum campo é tão longo; evita normalizar linhas enormes.
  if (trimmed.length > 60) return null;
  const name = fold(trimmed)
    .replace(/\s*_\s*/g, "_")
    .replace(/\s+/g, " ");
  return FIELD_NAMES.has(name) ? (name as FieldName) : null;
}

function isLongerThan(value: string, max: number): boolean {
  if (value.length <= max) return false;
  if (value.length > max * 2) return true;
  return [...value].length > max;
}

function excerpt(text: string): string {
  const chars = [...text.slice(0, EXCERPT_LENGTH * 2 + 2)];
  if (chars.length <= EXCERPT_LENGTH) return text;
  return `${chars.slice(0, EXCERPT_LENGTH).join("").trimEnd()}…`;
}

function questionLabel(question: QuestionDraft): string {
  return question.text ? `a pergunta "${excerpt(question.text)}"` : "a pergunta sem texto";
}

function joinLetters(letters: readonly string[]): string {
  if (letters.length === 1) return letters[0] ?? "";
  return `${letters.slice(0, -1).join(", ")} e ${letters[letters.length - 1]}`;
}

/** Confere o que falta ou se repete na pergunta aberta e a fecha. */
function closeQuestion(state: ParserState): void {
  const question = state.question;
  state.question = null;
  if (!question) return;

  const missing = OPTION_LETTERS.filter((_, i) => question.options[i] === null);
  if (missing.length > 0) {
    const what = missing.length === 1 ? "a opção" : "as opções";
    addError(
      state,
      question.line,
      `${questionLabel(question)} não tem ${what} ${joinLetters(missing)}.`,
    );
  }
  if (!question.answerSeen) {
    addError(
      state,
      question.line,
      `${questionLabel(question)} não tem a linha RESPOSTA: (com A, B, C ou D, depois das opções).`,
    );
  }
}

function closeRound(state: ParserState): void {
  closeQuestion(state);
  const round = state.round;
  state.round = null;
  if (round && round.questions.length === 0 && !round.hadOrphan) {
    addError(
      state,
      round.line,
      `a rodada "${excerpt(round.name)}" não tem nenhuma pergunta. Adicione uma linha P: ou apague a rodada.`,
    );
  }
}

function startRound(state: ParserState, line: number, value: string): void {
  closeRound(state);
  state.orphan = null;
  state.pastTop = true;
  if (!value)
    addError(
      state,
      line,
      "a linha RODADA: está vazia. Escreva o nome da rodada depois dos dois-pontos.",
    );
  const round: RoundDraft = {
    line,
    name: value || "sem nome",
    settings: {},
    questions: [],
    hadOrphan: false,
  };
  state.rounds.push(round);
  state.round = round;
}

function startQuestion(state: ParserState, line: number, value: string): void {
  closeQuestion(state);
  state.orphan = null;
  state.pastTop = true;
  if (!state.round) {
    state.round = { line, name: DEFAULT_ROUND_NAME, settings: {}, questions: [], hadOrphan: false };
    state.rounds.push(state.round);
  }
  if (!value) {
    addError(state, line, "a linha P: está vazia. Escreva a pergunta depois dos dois-pontos.");
  } else if (isLongerThan(value, QUESTION_MAX_LENGTH)) {
    addError(
      state,
      line,
      `a pergunta "${excerpt(value)}" passa de ${QUESTION_MAX_LENGTH} caracteres. Encurte o texto.`,
    );
  }
  const question: QuestionDraft = {
    line,
    text: value,
    options: [null, null, null, null],
    correct: null,
    answerSeen: false,
    explanationSeen: false,
    explanation: null,
    settings: {},
  };
  state.round.questions.push(question);
  state.question = question;
}

/** Abre um bloco solto: um erro só, e o resto do bloco não gera cascata. */
function startOrphan(state: ParserState, line: number, message: string): void {
  addError(state, line, message);
  state.orphan = {};
  if (state.round) state.round.hadOrphan = true;
}

/** Pergunta que recebe opções, RESPOSTA e EXPLICACAO, ou null (já reportado). */
function targetQuestion(state: ParserState, line: number, what: string): QuestionDraft | null {
  if (state.orphan) return null;
  if (state.question) return state.question;
  startOrphan(
    state,
    line,
    `${what} está fora de uma pergunta. Comece a pergunta com uma linha P:.`,
  );
  return null;
}

function addOption(state: ParserState, line: number, letter: string, value: string): void {
  const question = targetQuestion(state, line, `a opção ${letter}`);
  if (!question) return;
  const index = OPTION_LETTERS.indexOf(letter as (typeof OPTION_LETTERS)[number]);
  const repeated = question.options[index] !== null;

  if (question.answerSeen) {
    if (repeated) {
      startOrphan(
        state,
        line,
        `a opção ${letter} aparece de novo depois da RESPOSTA. Falta a linha P: da próxima pergunta?`,
      );
      return;
    }
    addError(
      state,
      line,
      `a opção ${letter} está depois da RESPOSTA. Coloque as quatro opções antes dela.`,
    );
  } else if (repeated) {
    addError(state, line, `a opção ${letter} aparece duas vezes em ${questionLabel(question)}.`);
    return;
  }

  if (!value) {
    addError(state, line, `a opção ${letter} está vazia.`);
  } else {
    if (isLongerThan(value, OPTION_MAX_LENGTH)) {
      addError(
        state,
        line,
        `a opção ${letter} passa de ${OPTION_MAX_LENGTH} caracteres. Encurte o texto.`,
      );
    }
    const key = value.replace(/\s+/g, " ");
    const twin = question.options.findIndex((o) => o !== null && o.replace(/\s+/g, " ") === key);
    if (twin >= 0) {
      addError(
        state,
        line,
        `as opções ${OPTION_LETTERS[twin]} e ${letter} têm o mesmo texto. Mude uma delas.`,
      );
    }
  }
  question.options[index] = value;
}

function setAnswer(state: ParserState, line: number, value: string): void {
  const question = targetQuestion(state, line, "a linha RESPOSTA:");
  if (!question) return;
  if (question.answerSeen) {
    addError(state, line, `RESPOSTA: está repetida em ${questionLabel(question)}. Deixe só uma.`);
    return;
  }
  question.answerSeen = true;
  const index = OPTION_LETTERS.indexOf(value.toUpperCase() as (typeof OPTION_LETTERS)[number]);
  if (index < 0) {
    addError(
      state,
      line,
      "RESPOSTA: precisa ser exatamente uma letra: A, B, C ou D (sem ponto nem texto).",
    );
    return;
  }
  question.correct = index as OptionIndex;
}

function setExplanation(state: ParserState, line: number, value: string): void {
  const question = targetQuestion(state, line, "a linha EXPLICACAO:");
  if (!question) return;
  if (question.explanationSeen) {
    addError(
      state,
      line,
      `EXPLICACAO: está repetida em ${questionLabel(question)}. Junte tudo em uma linha.`,
    );
    return;
  }
  question.explanationSeen = true;
  if (!value)
    addError(state, line, "a linha EXPLICACAO: está vazia. Escreva o texto ou apague a linha.");
  else question.explanation = value;
}

function setNumber(
  state: ParserState,
  line: number,
  name: "TEMPO" | "PONTOS",
  value: string,
): void {
  const settings =
    state.orphan ?? state.question?.settings ?? state.round?.settings ?? state.quizSettings;
  const seen = name === "TEMPO" ? "secondsSeen" : "pointsSeen";
  if (settings[seen]) {
    addError(
      state,
      line,
      `${name}: está repetido neste mesmo trecho (quiz, rodada ou pergunta). Deixe só um.`,
    );
    return;
  }
  settings[seen] = true;

  const [min, max] = name === "TEMPO" ? [MIN_SECONDS, MAX_SECONDS] : [MIN_POINTS, MAX_POINTS];
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!(number >= min && number <= max)) {
    const unit = name === "TEMPO" ? " de segundos" : "";
    addError(state, line, `${name}: precisa ser um número inteiro${unit} de ${min} a ${max}.`);
    return;
  }
  if (name === "TEMPO") settings.seconds = number;
  else settings.points = number;
}

function setTitle(state: ParserState, line: number, value: string): void {
  if (state.pastTop) {
    addError(
      state,
      line,
      "TITULO: precisa ficar no topo do arquivo, antes da primeira RODADA: ou P:.",
    );
  } else if (state.titleSeen) {
    addError(state, line, "TITULO: está repetido. Deixe só um.");
    return;
  } else if (!value) {
    addError(state, line, "a linha TITULO: está vazia. Escreva o nome do quiz.");
  } else {
    state.title = value;
  }
  state.titleSeen = true;
}

function setShuffle(
  state: ParserState,
  line: number,
  name: "EMBARALHAR_PERGUNTAS" | "EMBARALHAR_OPCOES",
  value: string,
): void {
  if (state.pastTop) {
    addError(
      state,
      line,
      `${name}: precisa ficar no topo do arquivo, antes da primeira RODADA: ou P:.`,
    );
    return;
  }
  if (state.shuffleSeen.has(name)) {
    addError(state, line, `${name}: está repetido. Deixe só um.`);
    return;
  }
  state.shuffleSeen.add(name);
  const folded = value.length <= 10 ? fold(value) : "";
  if (folded !== "SIM" && folded !== "NAO") {
    addError(state, line, `${name}: precisa ser SIM ou NAO.`);
    return;
  }
  if (name === "EMBARALHAR_PERGUNTAS") state.shuffleQuestions = folded === "SIM";
  else state.shuffleOptions = folded === "SIM";
}

function unknownLineMessage(line: string): string {
  if (/^[A-Za-z]\s*[).\-:]/.test(line) && !/^p\s*:/i.test(line)) {
    return "linha não reconhecida. As opções são escritas como A), B), C) e D).";
  }
  return "linha não reconhecida. Comece com um campo (como P: ou RESPOSTA:) ou com # para comentário; cada texto ocupa uma linha só.";
}

function parseLine(state: ParserState, raw: string, line: number): void {
  const text = raw.trim();
  if (!text || text.startsWith("#")) return;

  const option = OPTION_LINE.exec(text);
  if (option) {
    const letter = (option[1] ?? "").toUpperCase();
    addOption(state, line, letter, (option[2] ?? "").trim().normalize("NFC"));
    return;
  }

  const colon = text.indexOf(":");
  const name = colon >= 0 ? fieldName(text.slice(0, colon)) : null;
  if (!name) {
    addError(state, line, unknownLineMessage(text));
    return;
  }
  const value = text
    .slice(colon + 1)
    .trim()
    .normalize("NFC");

  switch (name) {
    case "TITULO":
      return setTitle(state, line, value);
    case "RODADA":
      return startRound(state, line, value);
    case "P":
      return startQuestion(state, line, value);
    case "RESPOSTA":
      return setAnswer(state, line, value);
    case "EXPLICACAO":
      return setExplanation(state, line, value);
    case "TEMPO":
    case "PONTOS":
      return setNumber(state, line, name, value);
    case "EMBARALHAR_PERGUNTAS":
    case "EMBARALHAR_OPCOES":
      return setShuffle(state, line, name, value);
  }
}

/** Só chamada sem erros: todas as perguntas têm 4 opções e resposta. */
function buildQuiz(state: ParserState): Quiz {
  const top = state.quizSettings;
  return {
    title: state.title,
    shuffleQuestions: state.shuffleQuestions ?? false,
    shuffleOptions: state.shuffleOptions ?? false,
    rounds: state.rounds.map((round) => ({
      name: round.name,
      questions: round.questions.map((q): QuizQuestion => {
        const [a, b, c, d] = q.options;
        return {
          text: q.text,
          options: [a ?? "", b ?? "", c ?? "", d ?? ""],
          correct: q.correct ?? 0,
          explanation: q.explanation,
          seconds: q.settings.seconds ?? round.settings.seconds ?? top.seconds ?? DEFAULT_SECONDS,
          points: q.settings.points ?? round.settings.points ?? top.points ?? DEFAULT_POINTS,
        };
      }),
    })),
  };
}

function isTooBig(text: string): boolean {
  // Cada unidade UTF-16 vale ao menos 1 byte em UTF-8: descarta o óbvio sem codificar.
  return text.length > QUIZ_MAX_BYTES || new TextEncoder().encode(text).length > QUIZ_MAX_BYTES;
}

export function parseQuiz(text: string): QuizParseResult {
  const source = text.startsWith("\uFEFF") ? text.slice(1) : text;
  if (isTooBig(source)) {
    return {
      ok: false,
      errors: [{ line: 1, message: "o arquivo é grande demais. O limite é 1 MB." }],
    };
  }

  const state: ParserState = {
    errors: [],
    title: "",
    titleSeen: false,
    shuffleQuestions: null,
    shuffleOptions: null,
    shuffleSeen: new Set(),
    quizSettings: {},
    rounds: [],
    round: null,
    question: null,
    pastTop: false,
    orphan: null,
  };

  const lines = source.split(/\r\n|\n|\r/);
  lines.forEach((line, i) => parseLine(state, line, i + 1));
  const hadOrphan = state.orphan !== null || state.rounds.some((r) => r.hadOrphan);
  closeRound(state);

  if (!state.titleSeen) {
    addError(state, 1, "o quiz não tem título. Escreva uma linha TITULO: no topo do arquivo.");
  }
  if (state.rounds.length === 0 && !hadOrphan) {
    addError(
      state,
      1,
      "o arquivo não tem nenhuma pergunta. Cada pergunta começa com uma linha P:.",
    );
  }

  if (state.errors.length > 0) {
    return { ok: false, errors: state.errors.sort((a, b) => a.line - b.line) };
  }
  return { ok: true, quiz: buildQuiz(state) };
}

export function buildPreview(quiz: Quiz): QuizPreview {
  let questionCount = 0;
  let estimatedMs = 0;
  for (const round of quiz.rounds) {
    estimatedMs += ESTIMATED_ROUND_INTRO_MS;
    for (const question of round.questions) {
      questionCount += 1;
      estimatedMs += question.seconds * 1000 + READING_MS + ESTIMATED_BREAK_MS;
    }
  }
  return {
    title: quiz.title,
    rounds: quiz.rounds.map((r) => ({ name: r.name, questions: r.questions.length })),
    questionCount,
    estimatedMs,
  };
}
