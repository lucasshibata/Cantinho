"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { BoardView, CALCADAO_CSS } from "./board-view";
import type { BoardGhost } from "./board-view";
import { FinalPanel, OthersSheet, TilingPanel } from "./controller-parts";
import { describeMove, describePick } from "./move-summary";
import { PilesView } from "./piles-view";
import { RulesSheet } from "./rules-sheet";
import type { Color, Input, PlayerView, Source, Target } from "./types";
import { isGameEvent } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

/*
 * Stone size: landscape is limited by the height (the board is ~7.8 stones tall and the shell
 * keeps a thin "Sair" bar) and by the width (the board takes ~40%); portrait by the width.
 * Piles use a slightly bigger stone (--pstone) because they are the tap targets.
 */
const CSS = `${CALCADAO_CSS}
.cal-ctl { --stone: clamp(18px, min(calc((100dvh - 8rem) / 7.8), calc(100vw * 0.037)), 46px); --pstone: calc(var(--stone) * 1.15); }
@media (orientation: portrait) { .cal-ctl { --stone: clamp(18px, calc((100vw - 2rem) / 12), 40px); --pstone: calc(var(--stone) * 1.2); } }
`;

interface Selection {
  source: Source;
  color: Color;
  target: Target | null;
}

interface LocalToast {
  key: number;
  message: string;
}

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function optionOf(view: PlayerView, sel: Selection | null) {
  if (!sel) return null;
  return view.options.find((o) => o.source === sel.source && o.color === sel.color) ?? null;
}

export default function CalcadaoController({ view, me, players, sendInput, lastEvent }: Props) {
  const [sel, setSel] = useState<Selection | null>(null);
  const [planned, setPlanned] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [othersOpen, setOthersOpen] = useState(false);
  const [localToast, setLocalToast] = useState<LocalToast | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const [prevTurn, setPrevTurn] = useState(view.myTurn);
  const [prevStage, setPrevStage] = useState(`${view.round}:${view.phase}`);

  const notify = (message: string) =>
    setLocalToast((prev) => ({ key: (prev?.key ?? 0) + 1, message }));

  // Piles are dealt again every round (pile 3 is another pile): a selection never crosses rounds.
  const stage = `${view.round}:${view.phase}`;
  let current = sel;
  if (prevStage !== stage) {
    setPrevStage(stage);
    current = null;
  } else if (sel && view.phase === "playing" && !optionOf(view, sel)) {
    // Someone else took the planned group while I waited.
    if (sel.target !== null) notify("Sua jogada planejada não dá mais");
    current = null;
  }
  if (current !== sel) {
    setSel(null);
    setPlanned(false);
  }

  // The turn just arrived: a plan made earlier must still be possible, with the fresh numbers.
  if (prevTurn !== view.myTurn) {
    setPrevTurn(view.myTurn);
    if (view.myTurn && current) {
      const target = current.target;
      const opt = optionOf(view, current);
      const stillValid =
        opt !== null && (target === null || opt.targets.some((t) => t.target === target && t.valid));
      if (!stillValid) {
        if (target !== null) notify("Sua jogada planejada não dá mais");
        setSel(null);
      }
      setPlanned(false);
    }
  }

  const option = optionOf(view, sel);
  const preview =
    option && sel && sel.target !== null ? (option.targets.find((t) => t.target === sel.target) ?? null) : null;
  const playing = view.phase === "playing";
  const canAct = playing && !view.spectator && view.myBoard !== null;

  // Vibrate when the turn becomes mine.
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (view.myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = view.myTurn;
  }, [view.myTurn]);

  // "Espiada": tell the TV what I am eyeing (only on my turn, only when it changes).
  const lastFocus = useRef("none");
  const submitted = useRef(false);
  const focusKey = option ? `${option.source}|${option.color}` : "none";
  useEffect(() => {
    if (!view.myTurn) {
      lastFocus.current = "none";
      submitted.current = false;
      return;
    }
    if (submitted.current || lastFocus.current === focusKey) return;
    lastFocus.current = focusKey;
    if (option) sendInput({ type: "focus", source: option.source, color: option.color });
    else sendInput({ type: "focus", source: null, color: null });
  }, [view.myTurn, focusKey, option, sendInput]);

  const serverToast =
    lastEvent &&
    isGameEvent(lastEvent.event) &&
    lastEvent.event.type === "rejected" &&
    lastEvent.event.playerId === me.id
      ? { key: lastEvent.key, message: lastEvent.event.message }
      : null;
  const dismissToast = useCallback(() => {
    setDismissedKey(serverToast?.key ?? null);
    setLocalToast(null);
  }, [serverToast?.key]);
  const shownServer = serverToast && serverToast.key !== dismissedKey ? serverToast : null;
  const toast = localToast ?? shownServer;

  const nameOf = (id: string | null): string => players.find((p) => p.id === id)?.name ?? "jogador";

  const clear = () => {
    setSel(null);
    setPlanned(false);
  };

  const pickGroup = (source: Source, color: Color) => {
    if (!canAct) return;
    if (sel && sel.source === source && sel.color === color) return clear();
    setSel({ source, color, target: null });
    setPlanned(false);
  };

  const pickTarget = (target: Target) => {
    if (!canAct) return;
    if (!option || !sel) {
      notify("Escolha primeiro as pedras de um monte");
      return;
    }
    const t = option.targets.find((x) => x.target === target);
    if (!t) return;
    if (!t.valid) {
      notify(t.reason ?? "Não dá para jogar aí");
      return;
    }
    setSel({ ...sel, target });
    setPlanned(false);
  };

  const confirm = () => {
    if (!option || !sel || sel.target === null || !view.myTurn) return;
    submitted.current = true;
    sendInput({ type: "take", source: option.source, color: option.color, target: sel.target });
    clear();
  };

  const ghost: BoardGhost | null =
    option && preview
      ? {
          target: preview.target,
          color: option.color,
          placed: preview.placed,
          toFloor: preview.target === "floor" ? Math.max(preview.toFloor, option.count) : preview.toFloor,
          takesMarker: option.takesMarker,
        }
      : null;

  const turnLabel = view.spectator
    ? "Assistindo"
    : view.myTurn
      ? "SUA VEZ"
      : view.turnId
        ? `Vez de ${nameOf(view.turnId)}`
        : "";

  const header = (
    <header className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-black uppercase tracking-wide">
        <span className="text-white/85">Rodada {view.round}</span>
        {!view.spectator && view.myBoard && (
          <span className="rounded-full bg-ink-2/85 px-3 py-1 tabular-nums ring-1 ring-white/30">
            {view.myBoard.score} pts
          </span>
        )}
        {playing && turnLabel && (
          <span
            role="status"
            className={cn(
              "rounded-full px-3 py-1",
              view.myTurn ? "bg-amber-300 text-ink" : "bg-ink-2/85 text-white ring-1 ring-white/30",
            )}
          >
            {turnLabel}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOthersOpen(true)}
          className="inline-flex min-h-10 touch-manipulation items-center gap-2 rounded-full bg-ink-2/85 px-3 text-sm font-black ring-2 ring-white/30"
        >
          <Icon name="users" /> Mesa
        </button>
        <button
          type="button"
          onClick={() => setRulesOpen(true)}
          aria-label="Como jogar"
          className="inline-flex min-h-10 min-w-10 touch-manipulation items-center justify-center gap-2 rounded-full bg-ink-2/85 px-3 text-sm font-black ring-2 ring-white/30"
        >
          <Icon name="question" /> <span className="hidden landscape:inline">Como jogar</span>
        </button>
      </div>
    </header>
  );

  const actionBar = canAct && (
    <div className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-2 ring-1 ring-white/20" aria-live="polite">
      {!option ? (
        <p className="text-center text-sm font-bold text-white/90">
          {view.myTurn
            ? "Sua vez: toque numa pedra de um monte ou do meio."
            : `Vez de ${nameOf(view.turnId)}. Já pode planejar: toque numa pedra.`}
        </p>
      ) : !preview ? (
        <>
          <p className="text-center text-sm font-bold text-white/90">
            {describePick(option)}
            {option.takesMarker && " (pega o marcador)"}: toque numa fileira ou no entulho.
          </p>
          <BigButton variant="secondary" className="min-h-10 py-1 text-base" onClick={clear}>
            Cancelar
          </BigButton>
        </>
      ) : (
        <>
          {!view.myTurn && (
            <p className="text-center text-xs font-black uppercase tracking-wide text-amber-300">
              {planned ? "Jogada planejada" : "Planejando"}
            </p>
          )}
          <p className="text-center text-base font-black leading-snug">{describeMove(option, preview)}</p>
          <div className="grid grid-cols-2 gap-2">
            <BigButton variant="secondary" className="min-h-10 py-1 text-base" onClick={clear}>
              Cancelar
            </BigButton>
            {view.myTurn ? (
              <BigButton className="min-h-10 py-1 text-base" onClick={confirm}>
                Confirmar
              </BigButton>
            ) : (
              <BigButton
                className="min-h-10 py-1 text-base"
                disabled={planned}
                onClick={() => setPlanned(true)}
              >
                {planned ? "Planejada" : "Planejar"}
              </BigButton>
            )}
          </div>
        </>
      )}
    </div>
  );

  const table = (
    <section
      className="flex min-h-0 flex-1 flex-col gap-2 landscape:overflow-y-auto"
      aria-label="Montes e meio"
    >
      {view.autopilot && (
        <p className="rounded-xl bg-sky-700 px-3 py-2 text-center text-sm font-black" role="status">
          <Icon name="robot" /> Jogamos por você enquanto estava fora
        </p>
      )}
      <PilesView
        factories={view.factories}
        center={view.center}
        markerInCenter={view.markerInCenter}
        selected={option ? { source: option.source, color: option.color } : null}
        onPick={canAct ? pickGroup : undefined}
      />
      {view.spectator && (
        <p className="rounded-2xl bg-ink-2/85 p-3 text-center text-lg font-black">
          <Icon name="eye" /> Você está assistindo esta partida.
        </p>
      )}
      <div className="mt-auto">{actionBar}</div>
    </section>
  );

  const board = view.myBoard && (
    <section className="flex flex-col items-center gap-1 landscape:shrink-0" aria-label="Seu calçadão">
      <h2 className="text-xs font-black uppercase tracking-widest text-white/85">Seu calçadão</h2>
      <BoardView
        board={view.myBoard}
        targets={option && playing ? option.targets : null}
        selectedTarget={sel?.target ?? null}
        ghost={ghost}
        onPickTarget={canAct ? pickTarget : undefined}
      />
    </section>
  );

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "cal-ctl touch-manipulation flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-2xl p-1 text-white transition-colors",
        view.myTurn && playing && "bg-emerald-900",
      )}
    >
      <style>{CSS}</style>
      {header}

      {view.phase === "final" ? (
        <FinalPanel view={view} me={me} players={players} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row">
          {view.phase === "tiling" ? (
            <section className="flex min-h-0 flex-1 flex-col gap-2 landscape:overflow-y-auto">
              <TilingPanel view={view} meId={me.id} />
            </section>
          ) : (
            table
          )}
          {board}
        </div>
      )}

      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      {othersOpen && (
        <OthersSheet view={view} meId={me.id} players={players} onClose={() => setOthersOpen(false)} />
      )}
      <Toast
        toastKey={toast?.key ?? 0}
        message={toast?.message ?? null}
        onDismiss={dismissToast}
      />
    </div>
  );
}
