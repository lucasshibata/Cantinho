"use client";

import { useEffect, useRef } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { cn } from "@party-games/ui";
import { isGameEvent } from "./types";
import type { Input, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

interface Look {
  bg: string;
  title: string;
  subtitle?: string;
}

function look(view: PlayerView): Look {
  switch (view.status) {
    case "go":
      return { bg: "bg-emerald-400 text-emerald-950", title: "APERTA!" };
    case "locked":
      return {
        bg: "bg-rose-600 text-white",
        title: "Queimou a largada!",
        subtitle: "Espere a próxima rodada",
      };
    case "pressed": {
      const time = view.reactionMs === null ? "" : `${view.reactionMs} ms`;
      const points = view.phase === "round_result" ? ` · +${view.points} pts` : "";
      return {
        bg: "bg-sky-500 text-white",
        title: `${view.position}º lugar`,
        subtitle: `${time}${points}`,
      };
    }
    case "missed":
      return { bg: "bg-slate-700 text-white/80", title: "Não apertou", subtitle: "+0 pts" };
    case "spectator":
      return {
        bg: "bg-slate-700 text-white/80",
        title: "Assistindo",
        subtitle: "Você entra no próximo jogo",
      };
    default:
      if (view.phase === "final") {
        return {
          bg: "bg-violet-600 text-white",
          title: `${view.rank ?? "-"}º lugar`,
          subtitle: `${view.total} pts`,
        };
      }
      return {
        bg: "bg-slate-600 text-white",
        title: "Espere…",
        subtitle: "Não aperte antes do sinal",
      };
  }
}

export default function BuzzerController({
  view,
  me,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const sentRound = useRef<number | null>(null);
  const lastKey = useRef<number | null>(null);

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    if (isGameEvent(lastEvent.event) && lastEvent.event.type === "go") vibrate(60);
  }, [lastEvent]);

  const canPress = view.phase === "get_ready" || view.phase === "go";
  const disabled =
    !canPress ||
    view.status === "locked" ||
    view.status === "pressed" ||
    view.status === "spectator";
  const { bg, title, subtitle } = look(view);

  function handlePress(): void {
    if (disabled || sentRound.current === view.round) return;
    sentRound.current = view.round;
    vibrate(view.phase === "go" ? 30 : [80, 40, 80]);
    sendInput({ type: "press" });
  }

  return (
    <div
      className="flex h-full w-full select-none flex-col gap-4 p-4"
      style={{ touchAction: "none" }}
    >
      <div className="flex items-center justify-between text-sm font-bold text-white/70">
        <span>
          {view.round > 0 ? `Rodada ${view.round} de ${view.totalRounds}` : "Prepare-se…"}
        </span>
        <span style={{ color: me.color }}>
          {me.avatar} {view.total} pts
        </span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <button
          type="button"
          aria-label="Botão de apertar"
          onPointerDown={handlePress}
          className={cn(
            "flex aspect-square w-full max-w-[28rem] select-none flex-col items-center justify-center gap-2 rounded-full p-6 text-center font-black shadow-2xl ring-8 transition-colors",
            bg,
            view.status === "go" && "scale-105",
          )}
          style={{
            touchAction: "none",
            WebkitUserSelect: "none",
            WebkitTouchCallout: "none",
            ["--tw-ring-color" as string]: me.color,
          }}
        >
          <span className={cn("leading-tight", view.status === "go" ? "text-5xl" : "text-3xl")}>
            {title}
          </span>
          {subtitle && <span className="text-lg font-bold opacity-90">{subtitle}</span>}
        </button>
      </div>
    </div>
  );
}
