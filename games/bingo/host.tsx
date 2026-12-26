"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import {
  BigButton,
  Icon,
  PlayerAvatar,
  cn,
  playClip,
  unlockAudio,
  useMuted,
  usePreloadClips,
} from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { BALL_SPIN_MS, MAX_NUMBER, RECENT_BALLS } from "./constants";
import { ConfirmDialog } from "./dialog";
import { Board } from "./host-board";
import { CheckCelebration } from "./host-celebration";
import { Parrot, parrotPoseFor, useIdle } from "./host-parrot";
import { Setup } from "./host-setup";
import { Final } from "./host-final";
import { BallStage, Flags, PrizeBanner, Rack, useArtPreload } from "./host-stage";
import { BingoStyles } from "./look";
import { ballLabel } from "./numbers";
import { CheckCardModal, HistoryModal, IntervalStepper, PaperModal, VoiceModal } from "./panels";
import { SOUNDS, SOUND_URLS, checksSound, phaseSound } from "./sounds";
import { announcementText, phraseFor } from "./speech-text";
import { cardOwnerName, checkSpeech, sortedWinners, stageLabel, WIN_MODE_LABEL } from "./texts";
import type { CheckView, ControlInput, DrawnBall, HostView, Phase } from "./types";
import {
  speak,
  unlockSpeech,
  usePortugueseVoices,
  useSpeaking,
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
 * som da bolinha e a TV fala. Ao recarregar a página nada gira: só bolinhas novas.
 */
function useReveal(
  drawn: readonly DrawnBall[],
  phase: Phase,
  onReveal: (n: number) => void,
): boolean {
  const [spinning, setSpinning] = useState(false);
  const previous = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const reveal = useRef(onReveal);
  reveal.current = onReveal;
  const phaseNow = useRef(phase);
  phaseNow.current = phase;

  useEffect(() => {
    const count = drawn.length;
    const before = previous.current;
    previous.current = count;
    if (before === null || count === before) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (count < before) {
      setSpinning(false);
      // Desfeita; na "Nova partida" (volta ao setup) as bolinhas somem sem som.
      if (phaseNow.current === "playing") playClip(SOUNDS.undo);
      return;
    }
    const last = drawn[count - 1];
    if (!last) return;
    setSpinning(true);
    playClip(SOUNDS.globe);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setSpinning(false);
      playClip(SOUNDS.ball);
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
    const clip = checksSound(fresh);
    if (clip) playClip(clip);
    for (const check of fresh) {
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

/**
 * Toca o suspense quando alguém (jogador ou papel) ENTRA em "por uma!" (nada ao recarregar).
 * Espera o globo parar: tocar durante o giro entregaria o que a bolinha vai fazer.
 */
function useNearSound(near: readonly string[], paperNear: readonly string[], spinning: boolean) {
  const seen = useRef<Set<string> | null>(null);
  const key = [...near.map((id) => `p:${id}`), ...paperNear.map((id) => `c:${id}`)];
  const signature = spinning ? null : key.join("|");
  useEffect(() => {
    if (signature === null) return;
    const current = new Set(signature ? signature.split("|") : []);
    const before = seen.current;
    seen.current = current;
    if (before === null) return;
    if ([...current].some((k) => !before.has(k))) playClip(SOUNDS.near);
  }, [signature]);
}

/** Som do começo do sorteio e da tela final (nada ao recarregar). */
function usePhaseSound(phase: Phase) {
  const seen = useRef<Phase | null>(null);
  useEffect(() => {
    const clip = phaseSound(seen.current, phase);
    seen.current = phase;
    if (clip) playClip(clip);
  }, [phase]);
}

/** Som e voz quando passa para o próximo prêmio (nada ao recarregar). */
function useStageAnnouncement(view: HostView, say: Announcer["say"]) {
  const seen = useRef<number | null>(null);
  const { stage, settings } = view;
  useEffect(() => {
    const before = seen.current;
    seen.current = stage;
    if (before === null || stage <= before) return;
    const current = settings.stages[stage];
    if (!current) return;
    playClip(SOUNDS.prize);
    const prize = current.prize ? ` Prêmio: ${current.prize}.` : "";
    say(`${stageLabel(stage)}: ${WIN_MODE_LABEL[current.mode]}.${prize}`, false);
  }, [stage, settings, say]);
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

function CurrentBall({
  last,
  spinning,
  count,
  announcer,
  view,
}: {
  last: number | null;
  spinning: boolean;
  count: number;
  announcer: Announcer;
  view: HostView;
}) {
  const speaking = useSpeaking();
  const idle = useIdle(view);
  const pose = parrotPoseFor({ spinning, speaking, idle, view });
  const phrase = last !== null && !spinning ? phraseFor(last, announcer.settings) : null;
  // O palco usa o espaço que sobrar: `--u` é 1% da altura ou da largura dele, o que for menor.
  return (
    <div className="min-h-0 w-full flex-1 [container-type:size]">
      <div className="flex h-full flex-col items-center justify-center [--u:min(1cqh,0.98cqw)]">
        <div className="relative w-[calc(100*var(--u))]">
          <BallStage last={last} spinning={spinning} count={count} />
          <Parrot pose={pose} className="absolute right-0 bottom-0 w-[calc(33*var(--u))]" />
        </div>
        <div className="mt-[calc(2*var(--u))] h-[calc(13*var(--u))] text-[length:calc(13*var(--u))] font-black leading-none text-white">
          {spinning ? "…" : last !== null ? ballLabel(last) : ""}
        </div>
        <div className="mt-[calc(1*var(--u))] h-[calc(6*var(--u))] whitespace-nowrap text-[length:calc(5*var(--u))] font-bold italic leading-none text-amber-200">
          {phrase ? `“${phrase}”` : ""}
        </div>
      </div>
    </div>
  );
}

const chipClass = "flex items-center gap-2 rounded-full px-4 py-1 text-xl font-black";

function PeopleStrip({
  view,
  players,
  send,
  spinning,
}: {
  view: HostView;
  players: Players;
  send: Send;
  spinning: boolean;
}) {
  // Só os vencedores do prêmio atual (os anteriores aparecem na tela final).
  const winners = sortedWinners(view.winners.filter((w) => w.stage === view.stage));
  // Enquanto o globo gira, "por uma!" e "tem bingo!" esperariam a bolinha aparecer.
  const near = spinning
    ? []
    : view.near.map((id) => players.find((p) => p.id === id)).filter((p): p is PublicPlayer => !!p);
  const paperNear = spinning ? [] : view.paperNear;
  const paperReady = spinning ? [] : view.paperReady;
  if (winners.length + near.length + paperNear.length + paperReady.length === 0) return null;
  return (
    <div className="flex max-h-full flex-wrap items-center justify-center gap-2 overflow-y-auto p-1">
      {paperReady.map((id) => (
        <span key={id} className={cn(chipClass, "bingo-pulse bg-emerald-500 text-white")}>
          <Icon name="trophy" /> Cartela #{id} tem bingo!
          <button
            type="button"
            className="rounded-full bg-ink-2/85 px-3 py-0.5 text-base text-white ring-2 ring-white/30"
            onClick={() => send({ type: "check_card", cardId: id })}
          >
            Conferir
          </button>
        </span>
      ))}
      {winners.map((w) => {
        const player = w.playerId ? players.find((p) => p.id === w.playerId) : undefined;
        return (
          <span key={`${w.stage}-${w.cardId}`} className={cn(chipClass, "bg-emerald-500 text-white")}>
            <Icon name="trophy" /> {w.place}º
            {player ? <PlayerAvatar player={player} size="sm" /> : null}
            {cardOwnerName(players, w.playerId, w.cardId)}
          </span>
        );
      })}
      {near.map((p) => (
        <span key={p.id} className={cn(chipClass, "bg-amber-300 text-ink")}>
          <PlayerAvatar player={p} size="sm" /> {p.name}: por uma!
        </span>
      ))}
      {paperNear.map((id) => (
        <span key={id} className={cn(chipClass, "bg-amber-300 text-ink")}>
          <Icon name="cards" /> Cartela #{id}: por uma!
        </span>
      ))}
    </div>
  );
}

type Dialog = "check" | "history" | "voice" | "paper" | "undo" | "reset" | "finish" | null;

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
  const small = "min-h-0 py-2 px-3 text-base";
  const intervalSeconds = view.settings.autoIntervalS;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-3xl bg-ink-2/85 p-2.5">
      <BigButton
        block={false}
        className="px-6 text-2xl"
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
          seconds={intervalSeconds}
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
      <BigButton block={false} variant="secondary" className={small} onClick={() => openDialog("paper")}>
        <Icon name="cards" /> Papel
        {view.paperCount > 0 && (
          <span className="ml-2 rounded-full bg-amber-300 px-2 text-ink">{view.paperCount}</span>
        )}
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

/* ------------------------------------------------------------------ */
/* TV                                                                  */
/* ------------------------------------------------------------------ */

export default function BingoHost({ view, players, sendInput }: HostViewProps<HostView, ControlInput>) {
  const announcer = useAnnouncer();
  const [audioReady, activateAudio] = useAudioGate();
  const [dialog, setDialog] = useState<Dialog>(null);
  useArtPreload();
  usePreloadClips(SOUND_URLS);
  usePhaseSound(view.phase);
  const spinning = useReveal(view.drawn, view.phase, announcer.announce);
  useCheckAnnouncements(view.checks, players, announcer.say);
  useNearSound(view.near, view.paperNear, spinning);
  useStageAnnouncement(view, announcer.say);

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
      {view.phase !== "final" && <Flags />}
      {!audioReady && view.phase !== "setup" && <SoundGate onActivate={activateAudio} />}

      {view.phase === "setup" && (
        <Setup
          view={view}
          send={sendInput}
          voiceStatus={announcer.status}
          onStart={() => {
            activateAudio();
            sendInput({ type: "begin" });
          }}
        />
      )}

      {view.phase === "playing" && (
        // `absolute`: a partida ocupa só o espaço livre da tela e nunca a faz crescer (nem rolar).
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0 flex flex-col gap-4">
            <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.65fr)_minmax(0,3.35fr)] gap-4">
              <section className="flex min-h-0 flex-col items-center gap-2 overflow-hidden rounded-3xl bg-ink-2/85 p-4">
                <PrizeBanner view={view} />
                <CurrentBall
                  last={last}
                  spinning={spinning}
                  count={view.drawn.length}
                  announcer={announcer}
                  view={view}
                />
                <div className="text-center text-2xl font-black text-white">
                  {view.drawn.length >= MAX_NUMBER
                    ? "Todas as bolinhas foram sorteadas"
                    : `${visible.length} de ${MAX_NUMBER} bolinhas sorteadas`}
                </div>
              </section>
              <div className="flex min-h-0 flex-col gap-4">
                {/* Proporção fixa (casas quase quadradas); só encolhe se faltar altura. */}
                <section className="aspect-[2.3] min-h-0 w-full shrink">
                  <Board drawn={drawnSet} last={last} />
                </section>
                <section className="flex min-h-[8rem] flex-1 items-center gap-4 rounded-3xl bg-ink-2/85 px-4 py-2">
                  <div className="flex h-full w-[24rem] shrink-0 flex-col items-center gap-1">
                    <span className="text-base font-bold uppercase leading-none tracking-wide text-white/80">
                      Anteriores
                    </span>
                    <div className="min-h-0 w-full flex-1">
                      <Rack balls={recent} />
                    </div>
                  </div>
                  <div className="flex h-full min-w-0 flex-1 items-center justify-center">
                    <PeopleStrip view={view} players={players} send={sendInput} spinning={spinning} />
                  </div>
                </section>
              </div>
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
          </div>
          <CheckCelebration view={view} players={players} send={sendInput} />
        </div>
      )}

      {view.phase === "final" && <Final view={view} players={players} />}

      {dialog === "check" && (
        <CheckCardModal onCheck={(cardId) => sendInput({ type: "check_card", cardId })} onClose={close} />
      )}
      {dialog === "paper" && <PaperModal view={view} send={sendInput} onClose={close} />}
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
