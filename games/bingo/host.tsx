"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import {
  BigButton,
  Icon,
  PlayerAvatar,
  cn,
  playCue,
  unlockAudio,
  useMuted,
} from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardGrid } from "./card-grid";
import { BALL_SPIN_MS, MAX_NUMBER, RECENT_BALLS } from "./constants";
import { ConfirmDialog } from "./dialog";
import { Board } from "./host-board";
import { Ball, BingoStyles } from "./look";
import { ballLabel } from "./numbers";
import {
  CheckCardModal,
  HistoryModal,
  IntervalStepper,
  SetupOptions,
  VoiceModal,
  VoiceNotice,
} from "./panels";
import { announcementText, phraseFor } from "./speech-text";
import {
  cardOwnerName,
  checkSpeech,
  checkTitle,
  missingText,
  placeLabel,
  sortedWinners,
  WIN_MODE_LABEL,
} from "./texts";
import type { CheckView, ControlInput, DrawnBall, HostView } from "./types";
import {
  speak,
  unlockSpeech,
  usePortugueseVoices,
  useVoiceSettings,
  type VoiceSettings,
} from "./voice";

type Players = readonly PublicPlayer[];
type Send = (input: ControlInput) => void;

/* ------------------------------------------------------------------ */
/* Voz e som                                                           */
/* ------------------------------------------------------------------ */

interface Announcer {
  settings: VoiceSettings;
  update: (patch: Partial<VoiceSettings>) => void;
  voices: SpeechSynthesisVoice[];
  status: ReturnType<typeof usePortugueseVoices>["status"];
  /** Fala, respeitando o botão de som da TV. */
  say: (text: string, interrupt?: boolean) => void;
  announce: (n: number) => void;
}

function useAnnouncer(): Announcer {
  const [settings, update] = useVoiceSettings();
  const { voices, status } = usePortugueseVoices();
  const { muted } = useMuted();
  // Refs: os temporizadores da revelação leem sempre as preferências atuais.
  const live = useRef({ settings, voices, muted });
  live.current = { settings, voices, muted };

  const say = useCallback((text: string, interrupt = true) => {
    const { settings: s, voices: v, muted: m } = live.current;
    if (!m) speak(text, s, v, interrupt);
  }, []);
  const announce = useCallback(
    (n: number) => say(announcementText(n, live.current.settings)),
    [say],
  );
  return { settings, update, voices, status, say, announce };
}

/**
 * A bolinha nova "gira" por `BALL_SPIN_MS` (som do globo) antes de aparecer; ao revelar toca o
 * "plim" e a TV fala. Ao recarregar a página nada gira: só bolinhas novas.
 */
function useReveal(drawn: readonly DrawnBall[], onReveal: (n: number) => void): boolean {
  const [spinning, setSpinning] = useState(false);
  const previous = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const reveal = useRef(onReveal);
  reveal.current = onReveal;

  useEffect(() => {
    const count = drawn.length;
    const before = previous.current;
    previous.current = count;
    if (before === null || count === before) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (count < before) {
      setSpinning(false); // desfeita
      return;
    }
    const last = drawn[count - 1];
    if (!last) return;
    setSpinning(true);
    playCue("globe");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setSpinning(false);
      playCue("plim");
      reveal.current(last.n);
    }, BALL_SPIN_MS);
  }, [drawn]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  return spinning;
}

/** Fala e toca o som de cada conferência nova (uma vez por id; nada ao recarregar). */
function useCheckAnnouncements(checks: readonly CheckView[], players: Players, say: Announcer["say"]) {
  const seen = useRef<number | null>(null);
  useEffect(() => {
    const maxId = checks.reduce((m, c) => Math.max(m, c.id), 0);
    if (seen.current === null) {
      seen.current = maxId;
      return;
    }
    const fresh = checks.filter((c) => c.id > (seen.current ?? 0));
    seen.current = Math.max(seen.current, maxId);
    for (const check of fresh) {
      playCue(check.result === "win" ? "win" : "wrong");
      say(checkSpeech(check, cardOwnerName(players, check.playerId, check.cardId)), false);
    }
  }, [checks, players, say]);
}

/** Libera áudio e voz no primeiro clique ou tecla na página (política de autoplay). */
function useAudioGate(): [boolean, () => void] {
  const [ready, setReady] = useState(false);
  const activate = useCallback(() => {
    unlockAudio();
    unlockSpeech();
    setReady(true);
  }, []);
  useEffect(() => {
    // A página já recebeu um clique (ex.: ao criar a sala): o navegador já deixa tocar.
    const activation = (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (activation?.hasBeenActive) activate();
    window.addEventListener("pointerdown", activate, { once: true });
    window.addEventListener("keydown", activate, { once: true });
    return () => {
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("keydown", activate);
    };
  }, [activate]);
  return [ready, activate];
}

/* ------------------------------------------------------------------ */
/* Partes da tela                                                      */
/* ------------------------------------------------------------------ */

function SoundGate({ onActivate }: { onActivate: () => void }) {
  return (
    <button
      type="button"
      onClick={onActivate}
      className="animate-pulse self-center rounded-full bg-amber-300 px-6 py-2 text-xl font-black text-ink"
    >
      <Icon name="sound" /> Clique para ativar o som
    </button>
  );
}

function Setup({
  view,
  send,
  onStart,
  announcer,
}: {
  view: HostView;
  send: Send;
  onStart: () => void;
  announcer: Announcer;
}) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-8">
      <div className="text-center">
        <h1 className="font-pixel text-[7rem] font-black leading-none text-white">BINGO</h1>
        <p className="mt-2 text-2xl text-white/85">
          75 bolinhas. A TV sorteia, fala e confere; cada celular já tem a sua cartela.
        </p>
      </div>
      <div className="rounded-3xl bg-ink-2/85 p-6">
        <SetupOptions
          settings={view.settings}
          onConfigure={(patch) => send({ type: "configure", ...patch })}
        />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <a
          href="/bingo/cartelas"
          target="_blank"
          rel="noreferrer"
          className="rounded-2xl bg-ink-2/85 px-6 py-4 text-xl font-extrabold text-white ring-2 ring-white/30 hover:ring-amber-300"
        >
          <Icon name="cards" /> Imprimir cartelas de papel
        </a>
        <BigButton block={false} className="px-10 text-2xl" onClick={onStart}>
          <Icon name="sound" /> Ativar som e começar
        </BigButton>
      </div>
      <VoiceNotice status={announcer.status} />
    </div>
  );
}

function CurrentBall({ last, spinning, count, announcer }: {
  last: number | null;
  spinning: boolean;
  count: number;
  announcer: Announcer;
}) {
  const phrase = last !== null && !spinning ? phraseFor(last, announcer.settings) : null;
  return (
    <div className="flex flex-col items-center gap-3">
      {spinning ? (
        <Ball n={null} size="15rem" spinning />
      ) : last === null ? (
        <Ball n={null} size="15rem" className="opacity-50" />
      ) : (
        <Ball key={count} n={last} size="15rem" className="bingo-drop" />
      )}
      <div className="h-[6.5rem] text-center text-[6rem] font-black leading-none text-white">
        {spinning ? "…" : last !== null ? ballLabel(last) : ""}
      </div>
      <div className="h-10 text-center text-3xl font-bold italic text-amber-200">
        {phrase ? `“${phrase}”` : ""}
      </div>
    </div>
  );
}

function Recent({ balls }: { balls: readonly number[] }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-lg font-bold uppercase tracking-wide text-white/80">Anteriores</span>
      <div className="flex h-[5rem] items-center gap-3">
        {balls.map((n, i) => (
          <Ball key={`${i}-${n}`} n={n} size="5rem" className={cn(i > 0 && "opacity-80")} />
        ))}
      </div>
    </div>
  );
}

function PeopleStrip({ view, players }: { view: HostView; players: Players }) {
  const winners = sortedWinners(view.winners);
  const near = view.near
    .map((id) => players.find((p) => p.id === id))
    .filter((p): p is PublicPlayer => !!p);
  if (winners.length === 0 && near.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      {winners.map((w) => {
        const player = w.playerId ? players.find((p) => p.id === w.playerId) : undefined;
        return (
          <span
            key={w.cardId}
            className="flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-1 text-xl font-black text-white"
          >
            <Icon name="trophy" /> {w.place}º
            {player ? <PlayerAvatar player={player} size="sm" /> : null}
            {cardOwnerName(players, w.playerId, w.cardId)}
          </span>
        );
      })}
      {near.map((p) => (
        <span
          key={p.id}
          className="flex items-center gap-2 rounded-full bg-amber-300 px-4 py-1 text-xl font-black text-ink"
        >
          <PlayerAvatar player={p} size="sm" /> {p.name}: por uma!
        </span>
      ))}
    </div>
  );
}

type Dialog = "check" | "history" | "voice" | "undo" | "reset" | "finish" | null;

function ControlBar({
  view,
  send,
  spinning,
  onRepeat,
  openDialog,
}: {
  view: HostView;
  send: Send;
  spinning: boolean;
  onRepeat: () => void;
  openDialog: (d: Dialog) => void;
}) {
  const c = view.controls;
  const allOut = view.drawn.length >= MAX_NUMBER;
  const small = "min-h-0 py-2 px-4 text-base";
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-3xl bg-ink-2/85 p-3">
      <BigButton
        block={false}
        className="px-8 text-2xl"
        disabled={!c.canDraw || spinning}
        onClick={() => send({ type: "draw" })}
        title="Espaço também sorteia"
      >
        {allOut ? "Todas as bolinhas foram sorteadas" : spinning ? "Sorteando…" : "Sortear bolinha"}
      </BigButton>
      <div className="flex items-center gap-2 rounded-2xl bg-ink/60 px-3 py-1">
        <BigButton
          block={false}
          variant={c.auto ? "danger" : "secondary"}
          className={small}
          disabled={!c.auto && !c.canAuto}
          onClick={() => send({ type: "auto", on: !c.auto })}
        >
          {c.auto ? "Pausar automático" : view.drawn.length > 0 ? "Continuar automático" : "Automático"}
        </BigButton>
        <IntervalStepper
          seconds={view.settings.autoIntervalS}
          onChange={(autoIntervalS) => send({ type: "configure", autoIntervalS })}
        />
      </div>
      <BigButton block={false} variant="secondary" className={small} onClick={onRepeat} disabled={view.drawn.length === 0}>
        <Icon name="reroll" /> Repetir
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("undo")} disabled={!c.canUndo}>
        <Icon name="back" /> Desfazer
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("check")} disabled={!c.canCheck}>
        <Icon name="check" /> Conferir cartela
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("history")}>
        <Icon name="scroll" /> Ordem
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("voice")}>
        <Icon name="sound" /> Voz
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("reset")} disabled={!c.canReset}>
        Nova partida
      </BigButton>
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("finish")} disabled={!c.canFinish}>
        <Icon name="flag" /> Encerrar
      </BigButton>
    </div>
  );
}

/** Conferências na tela: BINGO (espera Continuar/Encerrar) ou "Ainda não!" (some sozinho). */
function ChecksOverlay({
  view,
  players,
  send,
}: {
  view: HostView;
  players: Players;
  send: Send;
}) {
  if (view.checks.length === 0) return null;
  const drawn = new Set(view.drawn.map((b) => b.n));
  const pendingWin = view.controls.canResume;
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-black/70 p-8">
      <div className="flex flex-wrap items-stretch justify-center gap-6">
        {view.checks.map((check) => {
          const owner = cardOwnerName(players, check.playerId, check.cardId);
          const win = check.result === "win";
          const winCells = new Set(check.winCells);
          return (
            <div
              key={check.id}
              className={cn(
                "bingo-pop flex w-[26rem] flex-col items-center gap-3 rounded-3xl p-5",
                win ? "bg-emerald-600" : "bg-ink-2",
              )}
            >
              <div className={cn("text-center font-black text-white", win ? "text-5xl" : "text-3xl")}>
                {checkTitle(check, owner)}
              </div>
              <div className="text-lg font-bold text-white/85">Cartela #{check.cardId}</div>
              <CardGrid
                cells={check.cells}
                className="w-full text-[2rem]"
                lookOf={(n, index) =>
                  winCells.has(index) ? "win" : n === 0 || drawn.has(n) ? "marked" : "plain"
                }
              />
              {check.result === "not_yet" && (
                <div className="text-2xl font-black text-amber-300">{missingText(check.missing)}</div>
              )}
            </div>
          );
        })}
      </div>
      {pendingWin && (
        <div className="flex gap-4">
          <BigButton block={false} className="px-10 text-2xl" onClick={() => send({ type: "resume" })}>
            Continuar sorteio
          </BigButton>
          <BigButton
            block={false}
            variant="secondary"
            className="px-10 text-2xl"
            onClick={() => send({ type: "finish" })}
          >
            Encerrar partida
          </BigButton>
        </div>
      )}
    </div>
  );
}

function Final({ view, players }: { view: HostView; players: Players }) {
  const winners = sortedWinners(view.winners);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6">
      <h1 className="text-[6rem] font-black text-white">Fim do bingo!</h1>
      <p className="text-2xl text-white/85">
        {view.drawn.length} de {MAX_NUMBER} bolinhas · {WIN_MODE_LABEL[view.settings.winMode]}
      </p>
      {winners.length === 0 ? (
        <p className="text-4xl font-black text-white/85">Ninguém fez bingo desta vez.</p>
      ) : (
        <div className="flex w-full flex-col gap-3">
          {winners.map((w) => {
            const player = w.playerId ? players.find((p) => p.id === w.playerId) : undefined;
            return (
              <div key={w.cardId} className="flex items-center gap-5 rounded-2xl bg-ink-2/85 px-6 py-3">
                <span className="w-40 text-4xl font-black text-amber-300">{placeLabel(w.place)}</span>
                {player && <PlayerAvatar player={player} size="md" />}
                <span className="flex-1 truncate text-4xl font-bold text-white">
                  {cardOwnerName(players, w.playerId, w.cardId)}
                </span>
                <span className="text-xl text-white/80">na {w.ballCount}ª bolinha</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* TV                                                                  */
/* ------------------------------------------------------------------ */

export default function BingoHost({ view, players, sendInput }: HostViewProps<HostView, ControlInput>) {
  const announcer = useAnnouncer();
  const [audioReady, activateAudio] = useAudioGate();
  const [dialog, setDialog] = useState<Dialog>(null);
  const spinning = useReveal(view.drawn, announcer.announce);
  useCheckAnnouncements(view.checks, players, announcer.say);

  const visible = spinning ? view.drawn.slice(0, -1) : view.drawn;
  const last = spinning ? null : (visible[visible.length - 1]?.n ?? null);
  const drawnSet = new Set(visible.map((b) => b.n));
  const recent = visible
    .slice(spinning ? -RECENT_BALLS : -(RECENT_BALLS + 1), spinning ? undefined : -1)
    .map((b) => b.n)
    .reverse();

  // Espaço sorteia (no notebook), fora de campos de texto e botões.
  const canDraw = view.phase === "playing" && view.controls.canDraw && !spinning && dialog === null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !canDraw) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button")) return;
      e.preventDefault();
      sendInput({ type: "draw" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canDraw, sendInput]);

  const close = () => setDialog(null);
  const lastDrawn = view.drawn[view.drawn.length - 1]?.n;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <BingoStyles />
      {!audioReady && view.phase !== "setup" && <SoundGate onActivate={activateAudio} />}

      {view.phase === "setup" && (
        <Setup
          view={view}
          send={sendInput}
          announcer={announcer}
          onStart={() => {
            activateAudio();
            sendInput({ type: "begin" });
          }}
        />
      )}

      {view.phase === "playing" && (
        <>
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,2fr)_minmax(0,3.2fr)] gap-6">
            <section className="flex min-h-0 flex-col items-center justify-center gap-5 rounded-3xl bg-ink-2/85 p-5">
              <CurrentBall
                last={last}
                spinning={spinning}
                count={view.drawn.length}
                announcer={announcer}
              />
              <div className="text-3xl font-black text-white">
                {view.drawn.length >= MAX_NUMBER
                  ? "Todas as bolinhas foram sorteadas"
                  : `${visible.length} de ${MAX_NUMBER} bolinhas sorteadas`}
              </div>
              {recent.length > 0 && <Recent balls={recent} />}
              <PeopleStrip view={view} players={players} />
              <div className="text-lg font-bold text-white/70">
                Vale: {WIN_MODE_LABEL[view.settings.winMode]}
              </div>
            </section>
            <section className="min-h-0">
              <Board drawn={drawnSet} last={last} />
            </section>
          </div>
          <ControlBar
            view={view}
            send={sendInput}
            spinning={spinning}
            onRepeat={() => {
              if (lastDrawn !== undefined) announcer.announce(lastDrawn);
            }}
            openDialog={setDialog}
          />
          <ChecksOverlay view={view} players={players} send={sendInput} />
        </>
      )}

      {view.phase === "final" && <Final view={view} players={players} />}

      {dialog === "check" && (
        <CheckCardModal onCheck={(cardId) => sendInput({ type: "check_card", cardId })} onClose={close} />
      )}
      {dialog === "history" && <HistoryModal drawn={view.drawn} onClose={close} />}
      {dialog === "voice" && (
        <VoiceModal
          settings={announcer.settings}
          update={announcer.update}
          voices={announcer.voices}
          status={announcer.status}
          onTest={() => announcer.announce(lastDrawn ?? 52)}
          onClose={close}
        />
      )}
      {dialog === "undo" && lastDrawn !== undefined && (
        <ConfirmDialog
          title="Desfazer última bolinha?"
          message={`A bolinha ${ballLabel(lastDrawn)} volta para o globo.`}
          confirmLabel="Desfazer"
          onConfirm={() => sendInput({ type: "undo" })}
          onCancel={close}
        />
      )}
      {dialog === "reset" && (
        <ConfirmDialog
          title="Começar nova partida?"
          message="Todas as bolinhas voltam para o globo e os vencedores são apagados. As cartelas continuam as mesmas."
          confirmLabel="Nova partida"
          onConfirm={() => sendInput({ type: "reset" })}
          onCancel={close}
        />
      )}
      {dialog === "finish" && (
        <ConfirmDialog
          title="Encerrar o bingo?"
          message="A partida acaba e vai para o placar da sala."
          confirmLabel="Encerrar"
          onConfirm={() => sendInput({ type: "finish" })}
          onCancel={close}
        />
      )}
    </div>
  );
}
