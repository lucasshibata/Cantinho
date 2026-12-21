"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { FinalPanel, RoundEndPanel } from "./controller-result";
import { RackArea } from "./controller-rack";
import { canDropOn, canPickTile, parseDropAttr, toDestination, type DropTarget } from "./controller-select";
import { SetupPanel } from "./controller-setup";
import { OpeningBadge, PoolCounter, SeatsList, TurnClock } from "./controller-status";
import { TableArea, type BoardCtx } from "./controller-table";
import { RulesSheet } from "./rules-sheet";
import { TileView } from "./tile-view";
import type { Input, PlayerView } from "./types";
import { isGameEvent } from "./types";
import { useTileDrag } from "./use-drag";
import { useSortPref } from "./use-sort";

type Props = ControllerViewProps<PlayerView, Input>;

/*
 * Tile size for every phone. Landscape is the way this game is played: the left column (table on
 * top, rack below) gets the height under the shell's thin bar (~4rem). Roughly 9 tile heights
 * must fit (a couple of meld rows + 2 rack rows + labels), so the height gives (100dvh - 4rem)/9
 * and the width caps it so 14 tiles still fit one rack row-ish: ~24px on 568x320, ~31px on
 * 800x360, ~39px on 932x430. Portrait (tablet, desktop window) is limited by the width.
 */
const CSS = `
.tj-ctl { --tile: clamp(20px, min(calc((100dvh - 4rem) / 9), 4.2vw), 40px); }
@media (orientation: portrait) { .tj-ctl { --tile: clamp(22px, calc((100vw - 2rem) / 9.5), 40px); } }
`;

const SMALL_BUTTON = "min-h-10! rounded-xl! px-3! py-1.5! text-sm! normal-case";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

interface LocalToast {
  key: number;
  message: string;
}

export default function TijolinhosController({ view, me, players, sendInput, lastEvent }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sort, setSort] = useSortPref();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [localToast, setLocalToast] = useState<LocalToast | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);

  const playing = view.phase === "playing";
  const canAct = playing && !view.spectator && view.myTurn && view.turn !== null;
  // A selection never outlives its tile or my turn (the server moves things under me).
  const selected = canAct && selectedId !== null && canPickTile(view, selectedId) ? selectedId : null;

  const moveTile = (tileId: string, target: DropTarget) => {
    if (!canDropOn(view, tileId, target)) return;
    sendInput({ type: "move", tileId, to: toDestination(target) });
    setSelectedId(null);
  };

  const drag = useTileDrag({
    onTap: (tileId) => {
      if (!canPickTile(view, tileId)) return;
      setSelectedId((prev) => (prev === tileId ? null : tileId));
    },
    onDragStart: (tileId) => setSelectedId(tileId),
    onDrop: (tileId, drop) => {
      const target = parseDropAttr(drop);
      if (!target) return;
      if (canDropOn(view, tileId, target)) moveTile(tileId, target);
    },
  });

  const ctx: BoardCtx = {
    view,
    selectedId: selected,
    hover: drag.hover,
    draggingId: drag.draggingId,
    bind: drag.bind,
    onTarget: (target) => {
      if (selected) moveTile(selected, target);
    },
  };

  // Vibrate when the turn becomes mine.
  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (view.myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = view.myTurn;
  }, [view.myTurn]);

  // "Hurry" event for my turn: the last seconds.
  const hurryKey = lastEvent && isGameEvent(lastEvent.event) && lastEvent.event.type === "hurry" && lastEvent.event.playerId === me.id ? lastEvent.key : null;
  useEffect(() => {
    if (hurryKey !== null) vibrate([200, 100, 200]);
  }, [hurryKey]);

  const serverToast =
    lastEvent && isGameEvent(lastEvent.event) && lastEvent.event.type === "rejected" && lastEvent.event.playerId === me.id
      ? { key: lastEvent.key, message: lastEvent.event.message }
      : null;
  const dismissToast = useCallback(() => {
    setDismissedKey(serverToast?.key ?? null);
    setLocalToast(null);
  }, [serverToast?.key]);
  const shownServer = serverToast && serverToast.key !== dismissedKey ? serverToast : null;
  const toast = localToast ?? shownServer;

  const turnPlayerId = view.turn?.playerId ?? null;
  const turnName = players.find((p) => p.id === turnPlayerId)?.name ?? "jogador";
  const tag = view.spectator ? "Assistindo" : view.myTurn ? "SUA VEZ" : turnPlayerId ? `Vez de ${turnName}` : "";

  const confirm = () => view.turn && sendInput({ type: "confirm", seq: view.turn.seq });
  const draw = () => view.turn && sendInput({ type: "draw", seq: view.turn.seq });

  const status = (
    <div className="flex flex-wrap items-center gap-1.5 text-sm font-black uppercase tracking-wide">
      <span className="text-white/85">
        Rodada {view.round}/{view.totalRounds}
      </span>
      {playing && tag && (
        <span
          role="status"
          className={cn("rounded-full px-3 py-1", view.myTurn ? "bg-amber-300 text-ink" : "bg-ink-3 text-white ring-1 ring-white/30")}
        >
          {tag}
        </span>
      )}
      {playing && <TurnClock view={view} />}
      {canAct && !view.opened && view.turn && (
        <OpeningBadge ready={view.turn.openingReady === true} />
      )}
    </div>
  );

  const actions = canAct && (
    <div className="flex flex-col gap-1.5">
      <BigButton className={SMALL_BUTTON} disabled={!view.canConfirm} onClick={confirm}>
        <Icon name="check" /> Confirmar
      </BigButton>
      {!view.canConfirm && view.confirmBlockReason && (
        <p className="text-[0.7rem] font-bold leading-tight text-amber-200" aria-live="polite">
          {view.confirmBlockReason}
        </p>
      )}
      <div className="flex gap-1.5">
        <BigButton variant="secondary" className={cn(SMALL_BUTTON, "flex-1")} disabled={!view.canUndo} onClick={() => sendInput({ type: "undo" })}>
          <Icon name="back" /> Desfazer
        </BigButton>
        <BigButton variant="secondary" className={cn(SMALL_BUTTON, "flex-1")} disabled={!view.canDraw} onClick={draw}>
          {view.drawIsPass ? "Passar" : "Comprar"}
        </BigButton>
      </div>
    </div>
  );

  const aside = (
    <aside className="order-first flex min-h-0 flex-col gap-1.5 landscape:order-last landscape:overflow-y-auto landscape:p-0.5">
      {status}
      {view.autopilot && (
        <p className="rounded-xl bg-sky-700 px-2 py-1 text-xs font-black" role="status">
          <Icon name="robot" /> O piloto automático está jogando por você.
        </p>
      )}
      {view.autopilotNotice && (
        <p className="rounded-xl bg-sky-700 px-2 py-1 text-xs font-black" role="status">
          <Icon name="robot" /> O piloto automático jogou por você enquanto você estava fora.
        </p>
      )}
      {actions}
      <PoolCounter count={view.poolCount} passes={view.consecutivePasses} />
      <SeatsList view={view} meId={me.id} players={players} />
      <BigButton variant="ghost" block={false} className={cn(SMALL_BUTTON, "self-start")} onClick={() => setRulesOpen(true)}>
        <Icon name="question" /> Como jogar
      </BigButton>
    </aside>
  );

  const playingScreen = (
    <div className="grid min-h-0 flex-1 gap-2 landscape:grid-cols-[minmax(0,1fr)_11.5rem]">
      <div className="flex min-h-0 flex-col gap-1.5">
        <TableArea ctx={ctx} className="min-h-[9rem] flex-1 landscape:min-h-0 landscape:overflow-y-auto" />
        {view.spectator ? (
          <p className="rounded-2xl bg-ink-2/85 p-3 text-center text-base font-black">
            <Icon name="eye" /> Você está assistindo esta partida.
          </p>
        ) : (
          <RackArea ctx={ctx} sort={sort} onSort={setSort} className="shrink-0 landscape:max-h-[48%]" />
        )}
      </div>
      {aside}
    </div>
  );

  let body: React.ReactNode;
  if (view.phase === "setup") body = <SetupPanel view={view} send={sendInput} />;
  else if (view.phase === "round_end") body = <RoundEndPanel view={view} meId={me.id} players={players} send={sendInput} />;
  else if (view.phase === "final") body = <FinalPanel view={view} meId={me.id} players={players} />;
  else body = playingScreen;

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "tj-ctl flex min-h-0 flex-1 touch-manipulation flex-col gap-2 overflow-y-auto p-1 text-white",
        playing && "landscape:overflow-hidden",
      )}
    >
      <style>{CSS}</style>
      {/* Flat full-screen backdrop above `body::before`, green on my turn. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-0 transition-colors duration-500",
          view.myTurn && playing ? "bg-emerald-900" : "bg-ink-2",
        )}
        style={{ zIndex: -1 }}
      />
      {body}
      {drag.ghost && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[60]"
          style={{ left: drag.ghost.x, top: drag.ghost.y, transform: "translate(-50%, -70%)", fontSize: "var(--tile)" }}
        >
          <div className="rotate-6 opacity-90">
            <TileView tileId={drag.ghost.tileId} size="1em" selected />
          </div>
        </div>
      )}
      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      <Toast toastKey={toast?.key ?? 0} message={toast?.message ?? null} onDismiss={dismissToast} />
    </div>
  );
}
