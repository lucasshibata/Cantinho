"use client";

import { BigButton, Icon } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, DragEvent, ReactNode } from "react";
import { ART } from "./art";
import { QUIZ_MAX_BYTES } from "./constants";
import { AutoToggle } from "./host-controls";
import { Art, Mascot } from "./look";
import { QUIZ_TEMPLATE, QUIZ_TEMPLATE_FILENAME } from "./template";
import type { HostInput, HostView, QuizError, QuizPreview } from "./types";

export interface HostSetupProps {
  view: Extract<HostView, { phase: "setup" }>;
  /** Pessoas na partida (a TV mostra quantas estão prontas). */
  playerCount: number;
  sendInput(input: HostInput): void;
}

const TOO_BIG = "O quiz passa de 1 MB. Divida em arquivos menores.";
const NOT_UTF8 =
  "Não consegui ler os acentos. Salve o arquivo com a codificação UTF-8 (no Bloco de Notas: Salvar como, Codificação UTF-8) e envie de novo.";
const NO_ANSWER_MS = 10_000;

type ReadResult = { ok: true; text: string } | { ok: false; message: string };

async function readQuizFile(file: File): Promise<ReadResult> {
  if (!file.name.toLowerCase().endsWith(".txt")) {
    return { ok: false, message: "Escolha um arquivo de texto terminado em .txt." };
  }
  // +3: o BOM não conta no limite.
  if (file.size > QUIZ_MAX_BYTES + 3) return { ok: false, message: TOO_BIG };
  try {
    const buffer = await file.arrayBuffer();
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(buffer) };
  } catch (error) {
    const message = error instanceof TypeError ? NOT_UTF8 : "Não consegui abrir o arquivo.";
    return { ok: false, message };
  }
}

/** BOM e CRLF para o Bloco de Notas abrir os acentos e as linhas direito. */
function downloadTemplate(): void {
  const blob = new Blob(["\uFEFF", QUIZ_TEMPLATE.replace(/\n/g, "\r\n")], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = QUIZ_TEMPLATE_FILENAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const hasFiles = (transfer: DataTransfer | null) => transfer?.types.includes("Files") ?? false;

/** Um arquivo solto fora da área não pode fazer o navegador sair da página. */
function useBlockStrayFileDrop(): void {
  useEffect(() => {
    const block = (event: globalThis.DragEvent) => {
      if (hasFiles(event.dataTransfer)) event.preventDefault();
    };
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, []);
}

function SecondaryButton({ onClick, children }: { onClick(): void; children: ReactNode }) {
  return (
    <BigButton variant="secondary" block={false} className="px-8 text-2xl" onClick={onClick}>
      {children}
    </BigButton>
  );
}

function LoadActions({ onPick, onPaste }: { onPick(): void; onPaste(): void }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <BigButton block={false} className="px-8 text-2xl" onClick={onPick}>
        Escolher arquivo .txt
      </BigButton>
      <SecondaryButton onClick={onPaste}>Colar o texto</SecondaryButton>
      <SecondaryButton onClick={downloadTemplate}>Baixar modelo</SecondaryButton>
    </div>
  );
}

function Empty({ onPick, onPaste }: { onPick(): void; onPaste(): void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 nt-board p-12 text-center">
      <div className="flex items-end justify-center gap-6">
        <Mascot pose="acena" className="size-56" />
        <Art src={ART.openBook} className="w-52" />
      </div>
      <h1 className="text-6xl font-black text-white">Carregue o seu quiz</h1>
      <p className="max-w-4xl text-balance text-3xl font-bold text-white/85">
        Arraste o arquivo .txt para cá, escolha no computador ou cole o texto.
      </p>
      <LoadActions onPick={onPick} onPaste={onPaste} />
      <p className="text-2xl text-white/80">Primeira vez? Baixe o modelo e troque as perguntas.</p>
    </div>
  );
}

function Errors({
  errors,
  total,
  onPick,
  onPaste,
  onClear,
}: {
  errors: readonly QuizError[];
  total: number;
  onPick(): void;
  onPaste(): void;
  onClear(): void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-center gap-6">
        <Mascot pose="confuso" className="size-40" />
        <div className="nt-panel min-w-0 px-8 py-4 text-center">
          <h1 className="text-5xl font-black text-rose-300">
            {total === 1 ? "1 problema no quiz" : `${total} problemas no quiz`}
          </h1>
          <p className="mt-2 text-2xl font-bold text-white/85">
            Corrija o arquivo, salve e envie de novo (ou ajuste o texto colado).
            {total > errors.length && ` Mostrando os primeiros ${errors.length}.`}
          </p>
        </div>
        <Art src={ART.tornPage} className="h-32" />
      </div>
      <ul
        tabIndex={0}
        aria-label="Problemas encontrados"
        className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto nt-panel p-6"
      >
        {errors.map((error, i) => (
          <li key={i} className="break-words rounded-xl bg-ink-3/90 px-5 py-2 text-2xl text-white">
            <strong className="text-amber-300">Linha {error.line}:</strong> {error.message}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <LoadActions onPick={onPick} onPaste={onPaste} />
        <SecondaryButton onClick={onClear}>Limpar</SecondaryButton>
      </div>
    </div>
  );
}

function Preview({
  quiz,
  playerCount,
  busy,
  auto,
  sendInput,
  onStart,
  onClear,
}: {
  quiz: QuizPreview;
  playerCount: number;
  busy: boolean;
  auto: boolean;
  sendInput(input: HostInput): void;
  onStart(): void;
  onClear(): void;
}) {
  const minutes = Math.max(1, Math.round(quiz.estimatedMs / 60_000));
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-5 text-center">
      <div className="flex max-w-full items-center gap-6">
        <Mascot pose="parado" className="size-40" />
        <h1
          title={quiz.title}
          className="nt-board min-w-0 truncate px-14 py-8 text-6xl font-black leading-tight text-white"
        >
          {quiz.title}
        </h1>
        <Art src={ART.book} className="h-32" />
      </div>
      <p className="rounded-full bg-ink-2/85 px-6 py-1 text-3xl font-bold text-amber-300">
        {quiz.rounds.length === 1 ? "1 rodada" : `${quiz.rounds.length} rodadas`} ·{" "}
        {quiz.questionCount === 1 ? "1 pergunta" : `${quiz.questionCount} perguntas`} · cerca de{" "}
        {minutes} min
      </p>
      <div className="min-h-0 w-full max-w-6xl flex-1 overflow-y-auto">
        <ol className="grid grid-cols-2 gap-3">
          {quiz.rounds.map((round, i) => (
            <li
              key={i}
              className="flex min-w-0 items-center justify-between gap-4 nt-panel px-6 py-4 text-2xl text-white"
            >
              <span title={round.name} className="truncate font-black">
                {round.name}
              </span>
              <span className="shrink-0 font-bold text-white/85">
                {round.questions === 1 ? "1 pergunta" : `${round.questions} perguntas`}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <p className="rounded-full bg-ink-2/85 px-6 py-1 text-2xl font-bold text-white">
        <Icon name="eyeOff" /> As perguntas e respostas ficam escondidas até a hora ·{" "}
        {playerCount === 1 ? "1 pessoa na partida" : `${playerCount} pessoas na partida`}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <BigButton block={false} className="px-16 text-3xl" disabled={busy} onClick={onStart}>
          Começar
        </BigButton>
        <SecondaryButton onClick={onClear}>Trocar quiz</SecondaryButton>
        <AutoToggle auto={auto} sendInput={sendInput} className="text-2xl! min-h-16!" />
      </div>
    </div>
  );
}

function PastePanel({
  draft,
  onChange,
  onSubmit,
  onClose,
}: {
  draft: string;
  onChange(text: string): void;
  onSubmit(): void;
  onClose(): void;
}) {
  return (
    <div
      role="dialog"
      aria-label="Colar o texto do quiz"
      className="absolute inset-0 z-10 flex flex-col gap-4 nt-board p-12"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <h2 className="text-4xl font-black text-white">Cole o texto do quiz</h2>
      <textarea
        autoFocus
        value={draft}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        placeholder={
          "TITULO: Meu quiz\n\nP: Primeira pergunta?\nA) ...\nB) ...\nC) ...\nD) ...\nRESPOSTA: A"
        }
        className="min-h-0 w-full flex-1 resize-none rounded-2xl bg-ink-3 p-4 font-mono text-xl text-white ring-2 ring-white/30 focus:outline-none focus:ring-amber-300"
      />
      <div className="flex justify-center gap-4">
        <BigButton
          block={false}
          className="px-10 text-2xl"
          disabled={!draft.trim()}
          onClick={onSubmit}
        >
          Enviar
        </BigButton>
        <SecondaryButton onClick={onClose}>Fechar</SecondaryButton>
      </div>
    </div>
  );
}

export function HostSetup({ view, playerCount, sendInput }: HostSetupProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [pasting, setPasting] = useState(false);
  /** Mantido ao fechar o painel, para corrigir os erros e reenviar. */
  const [draft, setDraft] = useState("");
  const [dragging, setDragging] = useState(false);
  useBlockStrayFileDrop();

  // Qualquer view nova do servidor encerra o "Enviando…" e o aviso antigo.
  const [seenView, setSeenView] = useState(view);
  if (seenView !== view) {
    setSeenView(view);
    setSending(false);
    setNotice(null);
  }

  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => {
      setSending(false);
      setNotice("O servidor não respondeu. Confira a conexão e tente de novo.");
    }, NO_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [sending]);

  function load(text: string): void {
    if (new TextEncoder().encode(text).length > QUIZ_MAX_BYTES) {
      setNotice(TOO_BIG);
      return;
    }
    setNotice(null);
    setPasting(false);
    setSending(true);
    sendInput({ type: "load", text });
  }

  async function loadFile(file: File | undefined): Promise<void> {
    if (!file) return;
    const result = await readQuizFile(file);
    if (result.ok) load(result.text);
    else {
      setPasting(false);
      setNotice(result.message);
    }
  }

  function onPicked(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.target.files?.[0];
    // Permite escolher o mesmo arquivo de novo, já corrigido.
    event.target.value = "";
    void loadFile(file);
  }

  function onDrop(event: DragEvent): void {
    if (!hasFiles(event.dataTransfer)) return;
    event.preventDefault();
    setDragging(false);
    void loadFile(event.dataTransfer.files[0]);
  }

  const pick = () => inputRef.current?.click();
  const paste = () => setPasting(true);
  const clear = () => {
    setNotice(null);
    sendInput({ type: "clear" });
  };

  return (
    <div
      className="relative flex min-h-[30rem] w-full flex-1 flex-col"
      onDragOver={(event) => {
        if (!hasFiles(event.dataTransfer)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".txt,text/plain"
        className="hidden"
        onChange={onPicked}
      />
      {/* Fora do fluxo: listas longas rolam aqui dentro em vez de esticar a página. */}
      <div className="absolute inset-0 flex flex-col gap-4">
        {(notice || sending) && (
          <p
            role="status"
            className="rounded-2xl bg-ink-2/85 px-6 py-3 text-center text-2xl font-bold text-amber-300 ring-2 ring-white/30"
          >
            {sending ? "Enviando o quiz…" : notice}
          </p>
        )}
        {view.quiz ? (
          <Preview
            quiz={view.quiz}
            playerCount={playerCount}
            busy={sending}
            auto={view.auto}
            sendInput={sendInput}
            onStart={() => sendInput({ type: "start" })}
            onClear={clear}
          />
        ) : view.errorTotal > 0 ? (
          <Errors
            errors={view.errors}
            total={view.errorTotal}
            onPick={pick}
            onPaste={paste}
            onClear={clear}
          />
        ) : (
          <Empty onPick={pick} onPaste={paste} />
        )}
      </div>
      {pasting && (
        <PastePanel
          draft={draft}
          onChange={setDraft}
          onSubmit={() => load(draft)}
          onClose={() => setPasting(false)}
        />
      )}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center flex-col gap-6 nt-board text-6xl font-black text-white">
          <Art src={ART.openBook} className="nt-hover w-72" />
          Solte o arquivo aqui
        </div>
      )}
    </div>
  );
}
