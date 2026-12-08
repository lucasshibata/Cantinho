"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, InlineAvatar, cn } from "@party-games/ui";
import { BalloonSvg } from "./balloon-svg";
import { DEFAULT_PUMP_OPTIONS } from "./pump-detector";
import { useCountdown } from "./use-countdown";
import { useMotionPump, type MotionPump, type MotionStatus } from "./use-motion-pump";
import { isGameEvent } from "./types";
import type { Input, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

const FALLBACK_REASON: Partial<Record<MotionStatus, string>> = {
  insecure: "O sensor de movimento só funciona em HTTPS. Use o botão abaixo.",
  unsupported: "Este aparelho não tem sensor de movimento. Use o botão abaixo.",
  denied: "Sem permissão para o sensor de movimento. Use o botão abaixo.",
};

/** Bar that shows how hard the phone is moving (written in rAF, no re-renders). */
function ForceMeter({ motion }: { motion: MotionPump }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      const level = Math.min(
        1,
        Math.abs(motion.verticalRef.current) / (DEFAULT_PUMP_OPTIONS.threshold * 2),
      );
      if (bar.current) {
        bar.current.style.height = `${level * 100}%`;
        bar.current.style.backgroundColor = level >= 0.5 ? "#b6ff3b" : "#00e5ff";
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [motion.verticalRef]);
  return (
    <div
      className="relative h-full w-4 overflow-hidden rounded-full bg-white/10"
      aria-hidden="true"
    >
      <div className="absolute inset-x-0 bottom-1/2 h-0.5 bg-white/40" />
      <div ref={bar} className="absolute inset-x-0 bottom-0 rounded-full" />
    </div>
  );
}

/** Phone drawn sideways, bobbing up and down: "do this". */
function PumpHint() {
  return (
    <div className="flex items-center justify-center gap-3 text-lg font-bold text-white/80">
      <span className="inline-block rotate-90 text-4xl [animation:phone-pump_0.7s_ease-in-out_infinite]">
        📱
      </span>
      <span>Segure de lado e mexa para cima e para baixo!</span>
      <style>{`@keyframes phone-pump { 0%,100% { translate: 0 -10px; } 50% { translate: 0 10px; } }`}</style>
    </div>
  );
}

function MotionControls({
  motion,
  canPump,
  onTapPump,
}: {
  motion: MotionPump;
  canPump: boolean;
  onTapPump(): void;
}) {
  const { status } = motion;
  if (status === "needs-permission") {
    return (
      <div className="flex flex-col gap-2">
        <BigButton onClick={() => void motion.requestPermission()}>Ativar o movimento 📱</BigButton>
        <p className="text-center text-sm text-white/60">
          O iPhone pede permissão para usar o sensor de movimento.
        </p>
      </div>
    );
  }
  if (status === "checking") {
    return <p className="text-center text-lg font-bold text-white/70">Procurando o sensor…</p>;
  }
  if (status === "active") return <PumpHint />;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-center text-sm text-white/60">{FALLBACK_REASON[status]}</p>
      <BigButton
        disabled={!canPump}
        onPointerDown={(event) => {
          event.preventDefault();
          onTapPump();
        }}
        className="controls min-h-24 text-3xl"
      >
        Bombear! 🎈
      </BigButton>
    </div>
  );
}

export default function BalloonPumpController({
  view,
  me,
  players,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const lastKey = useRef<number | null>(null);
  const [burst, setBurst] = useState<number | null>(null);
  const left = useCountdown(view.remainingMs, view.phase);
  const playing = view.status === "playing";
  const sensing = view.status === "ready" || playing;

  const pump = useCallback(() => {
    if (!playing) return;
    sendInput({ type: "pump" });
    vibrate(12);
  }, [playing, sendInput]);

  const motion = useMotionPump(sensing, pump);

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event)) return;
    if (event.type === "pop" && event.playerId === me.id) {
      vibrate([60, 40, 90]);
      setBurst(lastEvent.key);
    }
  }, [lastEvent, me.id]);

  useEffect(() => {
    if (burst === null) return;
    const id = setTimeout(() => setBurst(null), 650);
    return () => clearTimeout(id);
  }, [burst]);

  const byId = new Map(players.map((p) => [p.id, p]));
  const seconds = left !== null ? Math.ceil(left / 1000) : null;
  const rival = view.bestOpponent ? byId.get(view.bestOpponent.playerId) : undefined;
  const winners = view.winnerIds.map((id) => byId.get(id)).filter((p) => p !== undefined);

  if (view.status === "spectator") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-7xl">🎈</div>
        <p className="text-2xl font-black">Assistindo à partida</p>
        <p className="text-white/70">Você entra na próxima rodada.</p>
      </div>
    );
  }

  let banner: ReactNode = "Bombeie!";
  if (view.status === "ready") banner = `Prepare-se… ${seconds ?? ""}`;
  else if (view.status === "won") {
    banner =
      view.playerCount > 1
        ? "🏆 Você venceu!"
        : `🎉 ${view.popped} ${view.popped === 1 ? "balão" : "balões"}!`;
  } else if (view.status === "lost") {
    banner =
      winners.length > 0 ? (
        <>
          {winners.map((w) => (
            <InlineAvatar key={w.id} player={w} className="mr-1" />
          ))}{" "}
          {winners.length === 1 ? `${winners[0]?.name} venceu` : "Empate no topo"}
        </>
      ) : (
        "Ninguém estourou balão 😅"
      );
  }

  return (
    <div className="controls flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-lg font-black">
        <span className="flex items-center gap-2" style={{ color: me.color }}>
          <InlineAvatar player={me} /> 🎈 {view.popped}
        </span>
        {view.phase === "playing" && seconds !== null && (
          <span className={cn("tabular-nums", seconds <= 5 ? "text-rose-300" : "text-white")}>
            ⏱ {seconds}s
          </span>
        )}
        {rival && view.bestOpponent && (
          <span className="flex items-center gap-1 text-white/60">
            <InlineAvatar player={rival} /> {view.bestOpponent.popped}
          </span>
        )}
      </div>

      <p
        aria-live="polite"
        className={cn(
          "text-center text-2xl font-black",
          view.status === "won" ? "text-pop-yellow" : "text-white",
        )}
      >
        {banner}
      </p>

      <div className="flex min-h-0 flex-1 items-stretch gap-3">
        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          <BalloonSvg
            color={me.color}
            fill={view.needed > 0 ? view.pumps / view.needed : 0}
            className={cn(
              "h-full max-h-[50vh] w-auto transition-opacity",
              burst !== null && "opacity-0",
            )}
          />
          {burst !== null && (
            <span
              key={burst}
              className="animate-pop-in absolute text-6xl font-black text-pop-yellow [text-shadow:0_4px_0_#ff2e93]"
            >
              POW!
            </span>
          )}
          {playing && (
            <span className="absolute bottom-0 rounded-full bg-black/30 px-3 py-1 text-sm font-bold tabular-nums text-white/80">
              {view.pumps}/{view.needed}
            </span>
          )}
        </div>
        {motion.status === "active" && sensing && <ForceMeter motion={motion} />}
      </div>

      {sensing ? (
        <MotionControls motion={motion} canPump={playing} onTapPump={pump} />
      ) : (
        <p className="text-center text-lg font-bold text-white/70">
          Você estourou {view.popped} {view.popped === 1 ? "balão" : "balões"} ·{" "}
          {view.playerCount > 1 ? `${view.rank}º lugar` : "olhe a TV!"}
        </p>
      )}
    </div>
  );
}
