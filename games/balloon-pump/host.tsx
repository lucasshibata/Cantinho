"use client";

import { useEffect, useRef, useState } from "react";
import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, PlayerAvatar, cn } from "@party-games/ui";
import type { BalloonScene, LabelPosition, ScenePlayer } from "./balloon-scene";
import { BalloonSvg } from "./balloon-svg";
import { useCountdown } from "./use-countdown";
import type { HostPlayerInfo, HostView } from "./types";

function NamePlate({ player, info }: { player: PublicPlayer; info: HostPlayerInfo }) {
  const pct = info.needed > 0 ? (info.pumps / info.needed) * 100 : 0;
  return (
    <div className="flex w-[11rem] flex-col items-center gap-[0.35rem] rounded-2xl bg-black/45 px-[0.75rem] py-[0.5rem] backdrop-blur-sm">
      <div className="flex w-full items-center gap-[0.5rem]">
        <span className="min-w-0 flex-1 truncate text-[1.2rem] font-black">{player.name}</span>
        <span className="text-[1.5rem] font-black tabular-nums text-pop-yellow">
          🎈{info.popped}
        </span>
      </div>
      <div className="h-[0.6rem] w-full overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full transition-[width] duration-150"
          style={{ width: `${pct}%`, backgroundColor: player.color }}
        />
      </div>
    </div>
  );
}

/** Plain HTML stage used when WebGL is unavailable. */
function FlatStage({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  return (
    <div className="flex flex-1 flex-wrap items-end justify-center gap-[2rem] p-[2rem]">
      {view.players.map((info) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        return (
          <div key={info.playerId} className="flex flex-col items-center gap-[0.75rem]">
            <BalloonSvg
              color={player.color}
              fill={info.pumps / info.needed}
              className="h-[14rem]"
            />
            <PlayerAvatar player={player} size="lg" />
            <NamePlate player={player} info={info} />
          </div>
        );
      })}
    </div>
  );
}

function useBalloonScene(players: ScenePlayer[], view: HostView) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BalloonScene | null>(null);
  const plates = useRef(new Map<string, HTMLDivElement>());
  const latest = useRef({ players, view });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latest.current = { players, view };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;
    const onLabels = (labels: LabelPosition[]) => {
      for (const label of labels) {
        const plate = plates.current.get(label.id);
        if (plate)
          plate.style.transform = `translate(${label.x}px, ${label.y}px) translate(-50%, 0)`;
      }
    };
    import("./balloon-scene").then(
      ({ BalloonScene: Scene }) => {
        if (disposed) return;
        try {
          const scene = new Scene(canvas, onLabels);
          sceneRef.current = scene;
          observer = new ResizeObserver(([entry]) => {
            if (entry) scene.resize(entry.contentRect.width, entry.contentRect.height);
          });
          observer.observe(canvas);
          scene.resize(canvas.clientWidth, canvas.clientHeight);
          scene.setPlayers(latest.current.players);
          scene.setView(latest.current.view);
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

  const playersKey = players.map((p) => `${p.id}|${p.avatar}|${p.color}`).join(",");
  useEffect(() => {
    sceneRef.current?.setPlayers(latest.current.players);
  }, [playersKey]);

  useEffect(() => {
    sceneRef.current?.setView(view);
  }, [view]);

  return { canvasRef, plates, failed };
}

export default function BalloonPumpHost({ view, players }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const participants = view.players
    .map((info) => byId.get(info.playerId))
    .filter((p): p is PublicPlayer => p !== undefined)
    .map((p) => ({ id: p.id, avatar: p.avatar, color: p.color }));
  const { canvasRef, plates, failed } = useBalloonScene(participants, view);
  const left = useCountdown(view.remainingMs, view.phase);
  const seconds = left !== null ? Math.ceil(left / 1000) : null;
  const winners = view.winnerIds.map((id) => byId.get(id)).filter((p) => p !== undefined);
  const solo = view.players.length === 1;
  const timePct = view.phase === "playing" && left !== null ? (left / view.roundMs) * 100 : 0;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-[1rem]">
      <div className="flex flex-col items-center gap-[0.5rem] text-center">
        {view.phase === "ready" && (
          <>
            <span className="text-[2.25rem] font-black text-pop-yellow">
              Peguem os celulares! {seconds ?? ""}
            </span>
            <span className="text-[1.4rem] font-bold text-white/80">
              📱 Segure de lado e mexa para cima e para baixo, como uma bomba de ar
            </span>
          </>
        )}
        {view.phase === "playing" && (
          <>
            <span
              className={cn(
                "text-[3rem] font-black tabular-nums",
                seconds !== null && seconds <= 5 ? "text-rose-300" : "text-white",
              )}
            >
              ⏱ {seconds ?? ""}
            </span>
            <div className="h-[0.75rem] w-[min(40rem,80%)] overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-pop-lime transition-[width] duration-200 ease-linear"
                style={{ width: `${timePct}%` }}
              />
            </div>
          </>
        )}
        {view.phase === "final" && (
          <span className="animate-pop-in inline-flex items-center gap-[0.75rem] text-[3rem] font-black text-pop-yellow">
            {winners.length === 0 && "Nenhum balão estourou 😅"}
            {winners.length > 0 &&
              (solo ? (
                <>
                  🎉 {view.players[0]?.popped} {view.players[0]?.popped === 1 ? "balão" : "balões"}!
                </>
              ) : (
                <>
                  🏆
                  {winners.map((w) => (
                    <InlineAvatar key={w.id} player={w} />
                  ))}
                  {winners.length === 1 ? `${winners[0]?.name} venceu!` : "Empate!"}
                </>
              ))}
          </span>
        )}
      </div>

      {failed ? (
        <FlatStage view={view} byId={byId} />
      ) : (
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          {view.players.map((info) => {
            const player = byId.get(info.playerId);
            if (!player) return null;
            return (
              <div
                key={info.playerId}
                ref={(node) => {
                  if (node) plates.current.set(info.playerId, node);
                  else plates.current.delete(info.playerId);
                }}
                className="absolute left-0 top-0 will-change-transform"
              >
                <NamePlate player={player} info={info} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
