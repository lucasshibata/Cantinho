"use client";

import { useEffect, useRef, useState } from "react";
import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import type { Layout, TableScene } from "./table-scene";
import { useCountdown } from "./use-countdown";
import { isGameEvent } from "./types";
import type { HostView, PointReason, Side } from "./types";

const REASON_TEXT: Record<PointReason, string> = {
  double_bounce: "Quicou duas vezes",
  net: "Bateu na rede",
  out: "Fora da mesa",
  missed: "Não devolveu",
  no_bounce: "Rebateu sem quicar",
  bad_serve: "Saque inválido",
  toss_missed: "Errou o saque",
  walkover: "Adversário saiu",
};

/** Hits in a rally shown as a counter above this value. */
const RALLY_COUNTER_FROM = 3;

/** Both humans: split screen. One bot: the human's side fills the screen. */
function layoutFor(view: HostView, byId: Map<string, PublicPlayer>): Layout {
  const bot0 = byId.get(view.sides[0].playerId)?.isBot === true;
  const bot1 = byId.get(view.sides[1].playerId)?.isBot === true;
  if (bot0 && !bot1) return 1;
  if (bot1 && !bot0) return 0;
  return "split";
}

function useTableScene(view: HostView, players: readonly PublicPlayer[], layout: Layout) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TableScene | null>(null);
  const latest = useRef({ view, players, layout });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latest.current = { view, players, layout };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;
    import("./table-scene").then(
      ({ TableScene: Scene }) => {
        if (disposed) return;
        try {
          const scene = new Scene(canvas);
          sceneRef.current = scene;
          observer = new ResizeObserver(([entry]) => {
            if (entry) scene.resize(entry.contentRect.width, entry.contentRect.height);
          });
          observer.observe(canvas);
          scene.resize(canvas.clientWidth, canvas.clientHeight);
          scene.setLayout(latest.current.layout);
          scene.update(latest.current.view, latest.current.players);
        } catch {
          setFailed(true);
        }
      },
      () => setFailed(true),
    );
    return () => {
      disposed = true;
      observer?.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setLayout(layout);
  }, [layout]);

  useEffect(() => {
    sceneRef.current?.update(view, players);
  }, [view, players]);

  return { canvasRef, failed };
}

function Message({
  view,
  side,
  seconds,
  byId,
}: {
  view: HostView;
  side: Side;
  seconds: number | null;
  byId: Map<string, PublicPlayer>;
}) {
  const nameOf = (s: Side | null) =>
    s === null ? "" : (byId.get(view.sides[s].playerId)?.name ?? "");
  const reason = view.lastPointReason ? REASON_TEXT[view.lastPointReason] : null;

  if (view.phase === "ready") return <>Prepare-se… {seconds}</>;
  if (view.phase === "serving") {
    return view.serverSide === side ? (
      <>Toque no celular para sacar</>
    ) : (
      <>{nameOf(view.serverSide)} vai sacar</>
    );
  }
  if (view.phase === "point") {
    return (
      <>
        {view.lastPointBy === side ? "Ponto!" : `Ponto de ${nameOf(view.lastPointBy)}`}
        {reason && <span className="mt-[0.25rem] block text-[1.6rem] text-white/85">{reason}</span>}
      </>
    );
  }
  if (view.phase === "paused") {
    const away = view.sides.findIndex((s) => s.away);
    const who = away >= 0 ? nameOf(away as Side) : "";
    return <>Pausado: esperando {who} voltar</>;
  }
  if (view.phase === "final") {
    return (
      <>
        <Icon name="trophy" /> {nameOf(view.winnerSide)} venceu!
      </>
    );
  }
  return null;
}

function Half({
  view,
  side,
  byId,
  seconds,
  className,
}: {
  view: HostView;
  side: Side;
  byId: Map<string, PublicPlayer>;
  seconds: number | null;
  className?: string;
}) {
  const me = view.sides[side];
  const opp = view.sides[side === 0 ? 1 : 0];
  const player = byId.get(me.playerId);
  const opponent = byId.get(opp.playerId);
  const serving = view.serverSide === side && view.phase !== "final";
  return (
    <div className={cn("pointer-events-none absolute inset-y-0 flex flex-col p-[1rem]", className)}>
      <div className="flex items-center justify-between gap-[0.75rem] rounded-2xl bg-black/45 px-[1rem] py-[0.5rem] text-white">
        <div className="flex min-w-0 items-center gap-[0.75rem]">
          {player && <PlayerAvatar player={player} size="sm" />}
          <div className="flex min-w-0 flex-col">
            <span className="max-w-[10rem] truncate text-[1.3rem] font-black">
              {player?.name ?? "…"}
            </span>
            <span className="h-[1.2rem] text-[1rem] font-bold text-pop-yellow">
              {serving ? "saque" : ""}
            </span>
          </div>
        </div>
        <div className="flex items-baseline gap-[0.5rem] tabular-nums">
          <span className="text-[3.5rem] font-black leading-none" style={{ color: player?.color }}>
            {me.score}
          </span>
          <span className="text-[1.5rem] font-black text-white/50">x</span>
          <span
            className="text-[2.5rem] font-black leading-none opacity-80"
            style={{ color: opponent?.color }}
          >
            {opp.score}
          </span>
        </div>
        <div className="flex flex-col items-end text-[0.95rem] font-bold text-white/60">
          <span>até {view.pointsToWin}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-start pt-[2rem] text-center">
        <div className="text-[2.6rem] font-black leading-tight text-white [text-shadow:0_0.2rem_0_rgba(0,0,0,0.45)]">
          <Message view={view} side={side} seconds={seconds} byId={byId} />
        </div>
      </div>
      {view.phase === "rally" && view.hits > RALLY_COUNTER_FROM && (
        <div className="self-center rounded-full bg-black/45 px-[1.25rem] py-[0.4rem] text-[1.4rem] font-black text-white">
          Troca de {view.hits} bolas
        </div>
      )}
    </div>
  );
}

export default function TableTennisHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    switch (event.type) {
      case "hit":
        return event.quality === "smash" ? ["hit", "whoosh"] : "hit";
      case "bounce":
        return "bounce";
      case "net":
        return "tap";
      case "toss":
        return "serve";
      case "point":
        return "point";
      case "game_over":
        return "win";
      default:
        return null;
    }
  });
  const byId = new Map(players.map((p) => [p.id, p]));
  const layout = layoutFor(view, byId);
  const { canvasRef, failed } = useTableScene(view, players, layout);
  const left = useCountdown(view.remainingMs, view.phase);
  const seconds = left !== null ? Math.ceil(left / 1000) : null;

  return (
    <div className="relative min-h-0 w-full flex-1 overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#9fd3f2] p-[2rem] text-center text-[2rem] font-black text-[#174a8b]">
          Não deu para abrir o 3D neste navegador. A partida continua nos celulares.
        </div>
      )}
      {layout === "split" ? (
        <>
          <Half view={view} side={0} byId={byId} seconds={seconds} className="left-0 w-1/2" />
          <Half view={view} side={1} byId={byId} seconds={seconds} className="right-0 w-1/2" />
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[0.25rem] -translate-x-1/2 bg-white/80" />
        </>
      ) : (
        <Half view={view} side={layout} byId={byId} seconds={seconds} className="inset-x-0" />
      )}
    </div>
  );
}
