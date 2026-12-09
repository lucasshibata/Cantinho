"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import { useCountdown } from "./use-countdown";
import type { HostSide, HostView, Side } from "./types";
import { isGameEvent } from "./types";

/** Table x (0..1) to a horizontal percentage inside the stage (leaves room for the rackets). */
const toLeft = (x: number): number => 7 + x * 86;
/** Table y (-1..1) to a vertical percentage inside the stage. */
const toTop = (y: number): number => 50 + y * 36;

function ScoreCard({
  side,
  info,
  player,
  serving,
  winner,
}: {
  side: Side;
  info: HostSide;
  player: PublicPlayer | undefined;
  serving: boolean;
  winner: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-[1rem] rounded-3xl bg-black/40 px-[1.25rem] py-[0.75rem]",
        side === 1 && "flex-row-reverse",
        winner && "ring-4 ring-pop-yellow",
      )}
    >
      {player && <PlayerAvatar player={player} size="md" />}
      <div className={cn("flex min-w-0 flex-col", side === 1 && "items-end")}>
        <span className="max-w-[12rem] truncate text-[1.5rem] font-black">
          {player?.name ?? "…"}
        </span>
        <span className="h-[1.5rem] text-[1.1rem] font-bold text-pop-yellow">
          {serving ? "saque" : ""}
        </span>
      </div>
      <span
        className="text-[4.5rem] font-black leading-none tabular-nums"
        style={{ color: player?.color }}
      >
        {info.score}
      </span>
    </div>
  );
}

function Racket({
  side,
  swings,
  y,
  color,
}: {
  side: Side;
  swings: number;
  y: number;
  color: string;
}) {
  return (
    <div
      className="absolute transition-[top] duration-200 ease-out"
      style={{
        top: `${toTop(y)}%`,
        [side === 0 ? "left" : "right"]: "1%",
        transform: "translateY(-50%)",
      }}
    >
      <div
        key={swings}
        className="text-[5rem] leading-none drop-shadow-[0_0.25rem_0_rgba(0,0,0,0.35)]"
        style={{
          transform: side === 1 ? "scaleX(-1)" : undefined,
          animation: swings > 0 ? "racket-swing 0.28s ease-out" : undefined,
          filter: `drop-shadow(0 0 0.6rem ${color})`,
        }}
      >
        <Icon name="paddle" />
      </div>
    </div>
  );
}

function Banner({
  view,
  left,
  byId,
}: {
  view: HostView;
  left: number | null;
  byId: Map<string, PublicPlayer>;
}) {
  const seconds = left !== null ? Math.ceil(left / 1000) : null;
  const nameOf = (side: Side | null) =>
    side === null ? "" : (byId.get(view.sides[side].playerId)?.name ?? "");
  if (view.phase === "ready") return <>Prepare-se… {seconds}</>;
  if (view.phase === "serving") return <>{nameOf(view.serverSide)} vai sacar</>;
  if (view.phase === "point") return <>Ponto de {nameOf(view.lastPointBy)}!</>;
  if (view.phase === "final") return <><Icon name="trophy" /> {nameOf(view.winnerSide)} venceu!</>;
  return view.hits > 2 ? <>Troca de {view.hits} bolas</> : null;
}

export default function TableTennisHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    if (event.type === "hit") return "hit";
    if (event.type === "serve") return "serve";
    if (event.type === "point") return "point";
    return "win";
  });
  const left = useCountdown(view.remainingMs, view.phase);
  const byId = new Map(players.map((p) => [p.id, p]));
  const [a, b] = view.sides;
  const ball = view.ball;
  const size = 2.2 * (1 + ball.lift * 0.7);
  const shadowOffset = ball.lift * 1.6;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-[1.5rem] p-[1.5rem]">
      <style>{`@keyframes racket-swing { 0% { rotate: -50deg; } 60% { rotate: 35deg; } 100% { rotate: 0deg; } }`}</style>

      <div className="flex w-full max-w-[75rem] items-center justify-between gap-[1rem]">
        <ScoreCard
          side={0}
          info={a}
          player={byId.get(a.playerId)}
          serving={view.serverSide === 0 && view.phase !== "final"}
          winner={view.winnerSide === 0}
        />
        <span className="text-[1.25rem] font-bold text-white/50">até {view.pointsToWin}</span>
        <ScoreCard
          side={1}
          info={b}
          player={byId.get(b.playerId)}
          serving={view.serverSide === 1 && view.phase !== "final"}
          winner={view.winnerSide === 1}
        />
      </div>

      <div className="relative aspect-[2/1] w-full max-w-[75rem] overflow-hidden rounded-[2rem] border-[0.5rem] border-white/80 bg-[#14558f] shadow-[0_1.5rem_4rem_rgba(0,0,0,0.5)]">
        {/* Table markings: outer lines, center line and net. */}
        <div className="absolute inset-[4%] rounded-[1rem] border-[0.2rem] border-white/60" />
        <div className="absolute inset-x-[4%] top-1/2 h-[0.2rem] -translate-y-1/2 bg-white/30" />
        <div className="absolute inset-y-0 left-1/2 w-[0.5rem] -translate-x-1/2 bg-white/80 shadow-[0_0_1rem_rgba(255,255,255,0.5)]" />

        <Racket
          side={0}
          swings={a.swings}
          y={ball.x < 0.5 ? ball.y : 0}
          color={byId.get(a.playerId)?.color ?? "#fff"}
        />
        <Racket
          side={1}
          swings={b.swings}
          y={ball.x >= 0.5 ? ball.y : 0}
          color={byId.get(b.playerId)?.color ?? "#fff"}
        />

        {view.phase !== "final" && view.phase !== "ready" && (
          <>
            <div
              className="absolute rounded-full bg-black/35 blur-[2px]"
              style={{
                width: `${2 * 1}rem`,
                height: "0.9rem",
                left: `${toLeft(ball.x)}%`,
                top: `calc(${toTop(ball.y)}% + ${shadowOffset}rem)`,
                transform: "translate(-50%, -50%)",
                transition: "left 40ms linear, top 40ms linear",
              }}
            />
            <div
              className="absolute rounded-full bg-white shadow-[0_0_1rem_rgba(255,255,255,0.8)]"
              style={{
                width: `${size}rem`,
                height: `${size}rem`,
                left: `${toLeft(ball.x)}%`,
                top: `${toTop(ball.y)}%`,
                transform: "translate(-50%, -50%)",
                transition: "left 40ms linear, top 40ms linear",
              }}
            />
          </>
        )}

        <div className="absolute inset-x-0 top-[6%] text-center text-[2.5rem] font-black [text-shadow:0_0.2rem_0_rgba(0,0,0,0.4)]">
          <Banner view={view} left={left} byId={byId} />
        </div>
      </div>
    </div>
  );
}
