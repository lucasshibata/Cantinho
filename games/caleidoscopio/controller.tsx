"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { BoardView, CALEIDOSCOPIO_CSS } from "./board-view";
import type { BoardGhost } from "./board-view";
import { FinalPanel, TilingPanel } from "./controller-parts";
import { describeMove, describePick } from "./move-summary";
import { PilesView } from "./piles-view";
import type { Color, Input, PlayerView, Source, Target } from "./types";
import { isGameEvent } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

/*
 * Stone size, for every phone. Landscape (the way this game is played): the board column has the
 * whole height below the shell's thin "Sair" bar (~5rem with the "Seu vitral" title) and is
 * ~8.4 stones tall; it is ~11.4 stones wide and must leave ~60% of the width to the piles, hence
 * 3.4vw. That gives ~19px on a 568x320 phone, ~27px on 800x360 and ~32px on 932x430.
 * Portrait (tablets, desktop windows) is limited by the width. Piles use a slightly bigger stone
 * (--pstone) because they are the tap targets.
 */
const CSS = `${CALEIDOSCOPIO_CSS}
.cal-ctl { --stone: clamp(16px, min(calc((100dvh - 5rem) / 8.4), calc(100vw * 0.034)), 38px); --pstone: calc(var(--stone) * 1.1); }
@media (orientation: portrait) { .cal-ctl { --stone: clamp(16px, calc((100vw - 2rem) / 12.5), 36px); --pstone: calc(var(--stone) * 1.15); } }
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

export default function CaleidoscopioController({ view, me, players, sendInput, lastEvent }: Props) {
  const [sel, setSel] = useState<Selection | null>(null);
  const [planned, setPlanned] = useState(false);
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
      notify("Escolha primeiro os vidros de um forno");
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

  // What the phone is waiting for, in one short line (the move summary once a target is picked).
  const hint = !canAct
    ? null
    : !option
      ? view.myTurn
        ? "Toque num vidro de um forno ou do meio."
        : `Já pode planejar: toque num vidro.`
      : !preview
        ? `${describePick(option)}${option.takesMarker ? " (pega o marcador)" : ""}: toque numa fileira ou nos cacos.`
        : `${!view.myTurn ? (planned ? "Planejada: " : "Planejando: ") : ""}${describeMove(option, preview)}`;

  // Small action buttons right next to the turn tag: no extra bar, no scroll.
  // `!`: BigButton has no class merging, its own min-h-14/px-6/py-4/text-xl must lose.
  const smallButton = "min-h-9! rounded-full! px-3! py-1! text-sm! normal-case";
  const actions = canAct && option && (
    <div className="flex items-center gap-1.5">
      <BigButton variant="secondary" block={false} className={smallButton} onClick={clear}>
        Cancelar
      </BigButton>
      {preview &&
        (view.myTurn ? (
          <BigButton block={false} className={smallButton} onClick={confirm}>
            Confirmar
          </BigButton>
        ) : (
          <BigButton
            block={false}
            className={smallButton}
            disabled={planned}
            onClick={() => setPlanned(true)}
          >
            {planned ? "Planejada" : "Planejar"}
          </BigButton>
        ))}
    </div>
  );

  const header = (
    <header className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-black uppercase tracking-wide">
        <span className="text-white/85">Rodada {view.round}</span>
        {!view.spectator && view.myBoard && (
          <span className="rounded-full bg-ink-3 px-3 py-1 tabular-nums ring-1 ring-white/30">
            {view.myBoard.score} pts
          </span>
        )}
        {playing && turnLabel && (
          <span
            role="status"
            className={cn(
              "rounded-full px-3 py-1",
              view.myTurn ? "bg-amber-300 text-ink" : "bg-ink-3 text-white ring-1 ring-white/30",
            )}
          >
            {turnLabel}
          </span>
        )}
        {actions}
      </div>
      {hint && (
        <p className="truncate text-xs font-bold text-white/90" aria-live="polite">
          {hint}
        </p>
      )}
    </header>
  );

  const table = (
    <section className="flex flex-1 flex-col gap-2" aria-label="Fornos e meio">
      {view.autopilotNotice && (
        <p className="rounded-xl bg-sky-700 px-3 py-2 text-center text-sm font-black" role="status">
          <Icon name="robot" /> O piloto automático jogou por você enquanto você estava fora.
        </p>
      )}
      <PilesView
        className="p-[calc(var(--pstone)*0.2)]"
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
    </section>
  );

  // Landscape: the board column takes the whole height (my-auto centers it without cutting the
  // top when a very short screen makes it scroll).
  const board = view.myBoard && (
    <section
      className="flex flex-col items-center p-1 landscape:min-h-0 landscape:shrink-0 landscape:overflow-y-auto"
      aria-label="Seu vitral"
    >
      <div className="flex flex-col items-center gap-1 landscape:my-auto">
        <h2 className="text-xs font-black uppercase tracking-widest text-white/85">Seu vitral</h2>
        <BoardView
          board={view.myBoard}
          targets={option && playing ? option.targets : null}
          selectedTarget={sel?.target ?? null}
          ghost={ghost}
          onPickTarget={canAct ? pickTarget : undefined}
        />
      </div>
    </section>
  );

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "cal-ctl touch-manipulation flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto text-white",
        view.phase !== "final" && "landscape:overflow-hidden",
      )}
    >
      <style>{CSS}</style>
      {/* The game covers the whole screen (no forest photo behind): a flat backdrop painted right
          above `body::before`, green on my turn. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-0 transition-colors duration-500",
          view.myTurn && playing ? "bg-emerald-900" : "bg-ink-2",
        )}
        style={{ zIndex: -1 }}
      />

      {view.phase === "final" ? (
        <>
          {header}
          <FinalPanel view={view} me={me} players={players} />
        </>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row">
          {/* Landscape: header + piles on the left (scrolls if needed), board on the right. */}
          <div className="flex flex-col gap-2 px-1 landscape:min-h-0 landscape:flex-1 landscape:overflow-y-auto">
            {header}
            {view.phase === "tiling" ? (
              <section className="flex flex-1 flex-col gap-2">
                <TilingPanel view={view} meId={me.id} />
              </section>
            ) : (
              table
            )}
          </div>
          {board}
        </div>
      )}

      <Toast
        toastKey={toast?.key ?? 0}
        message={toast?.message ?? null}
        onDismiss={dismissToast}
      />
    </div>
  );
}
