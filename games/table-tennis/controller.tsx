"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import { useCountdown } from "./use-countdown";
import { useMotionSwing } from "./use-motion-swing";
import { isGameEvent } from "./types";
import type { Input, PlayerView } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

/** Power sent when the player taps the button instead of swinging the phone. */
const TAP_POWER = 0.6;

export default function TableTennisController({
  view,
  me,
  players,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const lastKey = useRef<number | null>(null);
  const [flash, setFlash] = useState<"hit" | "point" | null>(null);
  const left = useCountdown(view.remainingMs, view.phase);
  const live = view.status === "playing" && (view.phase === "serving" || view.phase === "rally");

  const swing = useCallback(
    (power: number) => {
      if (!live) return;
      sendInput({ type: "swing", power });
      vibrate(15);
    },
    [live, sendInput],
  );

  const motion = useMotionSwing(view.status === "playing" && view.phase !== "final", swing);

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event) || view.side === null) return;
    if (event.type === "hit" && event.side === view.side) {
      vibrate(event.quality === "perfect" ? [30, 30, 50] : 30);
      setFlash("hit");
    } else if (event.type === "point") {
      vibrate(event.side === view.side ? [60, 40, 90] : 160);
      setFlash("point");
    }
  }, [lastEvent, view.side]);

  useEffect(() => {
    if (flash === null) return;
    const id = setTimeout(() => setFlash(null), 450);
    return () => clearTimeout(id);
  }, [flash]);

  const byId = new Map(players.map((p) => [p.id, p]));
  const opponent = view.opponentId ? byId.get(view.opponentId) : undefined;
  const seconds = left !== null ? Math.ceil(left / 1000) : null;

  if (view.status === "spectator") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-7xl"><Icon name="paddle" /></div>
        <p className="text-2xl font-black">Assistindo à partida</p>
        <p className="text-white/70">Você entra na próxima rodada.</p>
      </div>
    );
  }

  let banner = "Aguarde a bola…";
  let tone = "text-white/80";
  if (view.phase === "ready") banner = `Prepare-se… ${seconds ?? ""}`;
  else if (view.phase === "serving") {
    banner = view.canServe ? "Sua vez de sacar!" : "Adversário vai sacar…";
    tone = view.canServe ? "text-pop-yellow" : "text-white/80";
  } else if (view.phase === "rally") {
    if (view.inZone) {
      banner = "AGORA!";
      tone = "text-pop-lime";
    } else if (view.incoming) {
      banner = "Vem a bola…";
      tone = "text-pop-cyan";
    }
  } else if (view.phase === "point") {
    banner = view.wonLastPoint ? "Ponto seu!" : "Ponto do adversário";
    tone = view.wonLastPoint ? "text-pop-yellow" : "text-rose-300";
  } else if (view.phase === "final") {
    banner = view.status === "won" ? "Você venceu!" : "Você perdeu";
    tone = view.status === "won" ? "text-pop-yellow" : "text-white/80";
  }

  const sensorMessage =
    motion.status === "insecure"
      ? "O sensor de movimento só funciona em HTTPS. Use o botão."
      : motion.status === "unsupported"
        ? "Sem sensor de movimento neste aparelho. Use o botão."
        : motion.status === "denied"
          ? "Sem permissão para o sensor. Use o botão."
          : null;

  return (
    <div className="controls flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-2xl font-black">
        <span className="flex items-center gap-2" style={{ color: me.color }}>
          <InlineAvatar player={me} /> {view.myScore}
        </span>
        <span className="text-sm font-bold text-white/50">até {view.pointsToWin}</span>
        <span className="flex items-center gap-2 text-white/70">
          {view.oppScore} {opponent && <InlineAvatar player={opponent} />}
        </span>
      </div>

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-3xl text-center transition-colors",
          view.inZone ? "bg-pop-lime/20" : "bg-white/5",
          flash === "point" && "bg-pop-yellow/25",
        )}
      >
        <span
          className={cn(
            "inline-block text-8xl",
            flash === "hit" && "animate-pop-in",
            view.inZone && "animate-pop-in",
          )}
          style={{ transform: view.side === 1 ? "scaleX(-1)" : undefined }}
        >
          <Icon name="paddle" />
        </span>
        <p aria-live="polite" className={cn("px-2 text-3xl font-black", tone)}>
          {banner}
        </p>
        {live && motion.status === "active" && (
          <p className="px-4 text-base font-bold text-white/60">
            Dê uma raquetada com o celular na mão. Um movimento curto já vale!
          </p>
        )}
        {view.phase === "rally" && view.hits > 1 && (
          <p className="text-sm font-bold text-white/50">Troca de {view.hits} bolas</p>
        )}
      </div>

      {motion.status === "needs-permission" && view.status === "playing" && (
        <div className="flex flex-col gap-2">
          <BigButton onClick={() => void motion.requestPermission()}>
            <Icon name="phone" /> Ativar o movimento
          </BigButton>
          <p className="text-center text-sm text-white/60">
            O iPhone pede permissão para usar o sensor de movimento.
          </p>
        </div>
      )}
      {sensorMessage && <p className="text-center text-sm text-white/60">{sensorMessage}</p>}

      {view.phase !== "final" && (
        <BigButton
          disabled={!live}
          onPointerDown={(event) => {
            event.preventDefault();
            swing(TAP_POWER);
          }}
          className="controls min-h-24 text-3xl"
        >
          Raquetada!
        </BigButton>
      )}
      {seconds !== null && view.phase === "serving" && view.canServe && (
        <p className="text-center text-sm text-white/50">Saque automático em {seconds}s</p>
      )}
    </div>
  );
}
