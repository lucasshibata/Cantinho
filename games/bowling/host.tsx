"use client";

import { useEffect, useRef, useState } from "react";
import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import type { BowlingScene } from "./bowling-scene";
import { PIN_POSITIONS } from "./rules";
import { useCountdown } from "./use-countdown";
import type { HostPlayerInfo, HostView, ResultKind } from "./types";
import { isGameEvent } from "./types";

const RESULT_BANNER: Record<ResultKind, string> = {
  strike: "STRIKE!",
  spare: "SPARE!",
  gutter: "Canaleta…",
  miss: "Nenhum pino",
  pins: "",
};

function useBowlingScene(view: HostView, ballColor: string) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<BowlingScene | null>(null);
  const latest = useRef({ view, ballColor });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latest.current = { view, ballColor };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;
    import("./bowling-scene").then(
      ({ BowlingScene: Scene }) => {
        if (disposed) return;
        try {
          const scene = new Scene(canvas);
          sceneRef.current = scene;
          observer = new ResizeObserver(([entry]) => {
            if (entry) scene.resize(entry.contentRect.width, entry.contentRect.height);
          });
          observer.observe(canvas);
          scene.resize(canvas.clientWidth, canvas.clientHeight);
          scene.setView(latest.current.view, latest.current.ballColor);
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
    sceneRef.current?.setView(view, ballColor);
  }, [view, ballColor]);

  return { canvasRef, failed };
}

/** Plain top-down pins, used when WebGL is unavailable. */
function FlatLane({ standing }: { standing: boolean[] }) {
  return (
    <div className="relative mx-auto my-[2rem] h-[20rem] w-[24rem]">
      {PIN_POSITIONS.map((pin, i) => (
        <div
          key={i}
          className={cn(
            "absolute h-[2.5rem] w-[2.5rem] -translate-x-1/2 rounded-full border-4 border-white text-center text-[1.2rem] font-black leading-[2rem]",
            standing[i] ? "bg-white text-black" : "bg-transparent opacity-30",
          )}
          style={{ left: `${50 + pin.x * 40}%`, top: `${pin.z * 80 + 5}%` }}
        >
          {i + 1}
        </div>
      ))}
    </div>
  );
}

function Scorecard({
  info,
  player,
  active,
}: {
  info: HostPlayerInfo;
  player: PublicPlayer | undefined;
  active: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-stretch gap-[0.25rem] rounded-xl px-[0.5rem] py-[0.25rem] transition-colors",
        active ? "bg-pop-yellow/25 ring-2 ring-pop-yellow" : "bg-black/35",
      )}
    >
      <div className="flex w-[9.5rem] items-center gap-[0.5rem]">
        {player && <PlayerAvatar player={player} size="xs" />}
        <span className="truncate text-[1.1rem] font-black">{player?.name ?? "…"}</span>
      </div>
      {Array.from({ length: 10 }, (_, frame) => {
        const marks = info.marks[frame] ?? [];
        const slots = frame === 9 ? 3 : 2;
        return (
          <div
            key={frame}
            className={cn(
              "flex flex-col rounded-md bg-ink-2/85 text-center",
              frame === 9 ? "w-[4.8rem]" : "w-[3.6rem]",
            )}
          >
            <div className="flex justify-end">
              {Array.from({ length: slots }, (_, slot) => (
                <span
                  key={slot}
                  className="w-[1.2rem] border-b border-l border-white/20 text-[0.95rem] font-black leading-[1.3rem]"
                >
                  {marks[slot] ?? ""}
                </span>
              ))}
            </div>
            <span className="text-[1.15rem] font-black leading-[1.6rem] tabular-nums">
              {info.totals[frame] ?? ""}
            </span>
          </div>
        );
      })}
      <div className="flex w-[3.8rem] items-center justify-center rounded-md bg-white/20 text-[1.5rem] font-black tabular-nums text-pop-yellow">
        {info.total}
      </div>
    </div>
  );
}

export default function BowlingHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    if (event.type === "roll") return "roll";
    if (event.type === "game_over") return "win";
    if (event.kind === "strike") return "strike";
    if (event.kind === "gutter" || event.kind === "miss") return "lose";
    return "pins";
  });
  const byId = new Map(players.map((p) => [p.id, p]));
  const turnPlayer = view.turnPlayerId ? byId.get(view.turnPlayerId) : undefined;
  const { canvasRef, failed } = useBowlingScene(view, turnPlayer?.color ?? "#8b5cf6");
  const left = useCountdown(view.remainingMs, view.phase);
  const seconds = left !== null ? Math.ceil(left / 1000) : null;
  const winners = view.winnerIds.map((id) => byId.get(id)).filter((p) => p !== undefined);
  const last = view.lastResult;
  const lastPlayer = last ? byId.get(last.playerId) : undefined;
  const bigResult =
    view.phase === "result" && last
      ? last.kind === "pins"
        ? `${last.pins} ${last.pins === 1 ? "pino" : "pinos"}`
        : RESULT_BANNER[last.kind]
      : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-[0.75rem]">
      <div className="flex min-h-[3.5rem] items-center justify-center gap-[1rem] text-center">
        {view.phase === "ready" && (
          <span className="text-[2.25rem] font-black text-pop-yellow">
            Peguem os celulares! {seconds ?? ""}
          </span>
        )}
        {view.phase !== "ready" && view.phase !== "final" && turnPlayer && (
          <>
            <PlayerAvatar player={turnPlayer} size="sm" />
            <span className="text-[2rem] font-black" style={{ color: turnPlayer.color }}>
              {turnPlayer.name}
            </span>
            <span className="text-[1.5rem] font-bold text-white/85">
              Frame {view.frame} · bola {view.ball}
            </span>
            {view.phase === "aiming" && seconds !== null && (
              <span
                className={cn(
                  "text-[1.5rem] font-bold tabular-nums",
                  seconds <= 8 ? "text-rose-300" : "text-white/80",
                )}
              >
                <Icon name="timer" /> {seconds}s
              </span>
            )}
          </>
        )}
        {view.phase === "final" && (
          <span className="animate-pop-in inline-flex items-center gap-[0.75rem] text-[2.75rem] font-black text-pop-yellow">
            <Icon name="trophy" />
            {winners.map((w) => (
              <InlineAvatar key={w.id} player={w} />
            ))}
            {winners.length === 1 ? `${winners[0]?.name} venceu!` : "Empate!"}
          </span>
        )}
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl">
        {failed ? (
          <FlatLane standing={view.standing} />
        ) : (
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        )}
        {view.phase === "aiming" && turnPlayer && (
          <p className="absolute inset-x-0 bottom-[1rem] text-center text-[1.6rem] font-black text-white [text-shadow:0_0.15rem_0_rgba(0,0,0,0.5)]">
            <Icon name="phone" /> {turnPlayer.name}: arraste para mirar, segure o botão, balance e solte!
          </p>
        )}
        {bigResult && (
          <div
            key={view.roll?.key}
            className="animate-pop-in pointer-events-none absolute inset-x-0 top-[12%] text-center"
          >
            <span className="text-[5rem] font-black text-pop-yellow [text-shadow:0_0.3rem_0_#ff2e93]">
              {bigResult}
            </span>
            {lastPlayer && last?.kind === "pins" && (
              <p className="text-[1.6rem] font-bold text-white/80">{lastPlayer.name}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-[0.35rem]">
        {view.players.map((info) => (
          <Scorecard
            key={info.playerId}
            info={info}
            player={byId.get(info.playerId)}
            active={info.playerId === view.turnPlayerId && view.phase !== "final"}
          />
        ))}
      </div>
    </div>
  );
}
