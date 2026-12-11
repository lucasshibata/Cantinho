"use client";

import { useEffect, useRef } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import { useCountdown } from "./use-countdown";
import { useOrientation } from "./use-orientation";
import type { PadReason } from "./use-orientation";
import type { Tilt } from "./orientation-math";
import { isGameEvent } from "./types";
import type { Input, PlayerView, PointReason } from "./types";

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

const PAD_REASON_TEXT: Record<PadReason, string> = {
  insecure:
    "O sensor só funciona em HTTPS. Arraste para os lados para mover a raquete e para cima para bater.",
  unsupported:
    "Sem sensor neste aparelho. Arraste para os lados para mover a raquete e para cima para bater.",
  denied:
    "Sem permissão para o sensor. Arraste para os lados para mover a raquete e para cima para bater.",
};

/** Lean of the phone's top (degrees) that puts the indicator dot at the edge (matches the paddle reach). */
const INDICATOR_LATERAL_DEG = 32;
/** Forward angle (degrees) that puts the dot at the top (a full swing). */
const INDICATOR_FORWARD_DEG = 90;

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function clamp(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

/** Phone outline leaning like the top of the phone; the dot shows where the paddle goes (side) and the swing (up). */
function TiltIndicator({ tilt, color }: { tilt: Tilt; color: string }) {
  const x = clamp(tilt.lateral / INDICATOR_LATERAL_DEG) * 42;
  const y = -clamp(Math.max(0, tilt.forward) / INDICATOR_FORWARD_DEG) * 42;
  const lean = Math.max(-60, Math.min(60, tilt.lateral));
  return (
    <div className="relative h-32 w-32 rounded-full bg-ink-2/85" aria-hidden>
      <div className="absolute left-1/2 top-1/2 h-px w-full -translate-x-1/2 bg-white/20" />
      <div className="absolute left-1/2 top-1/2 h-full w-px -translate-y-1/2 bg-white/20" />
      <div
        className="absolute left-1/2 top-1/2 h-20 w-10 rounded-xl border-4"
        style={{ borderColor: color, transform: `translate(-50%, -50%) rotate(${lean}deg)` }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-4 w-4 rounded-full bg-pop-yellow"
        style={{ transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))` }}
      />
    </div>
  );
}

export default function TableTennisController({
  view,
  me,
  players,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const lastKey = useRef<number | null>(null);
  const left = useCountdown(view.remainingMs, view.phase);
  const playing = view.status === "playing";
  const live = playing && view.phase !== "final";
  const orientation = useOrientation(live, sendInput);
  const { started, status, start, recalibrate, tilt, padHandlers } = orientation;

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event) || view.side === null) return;
    if (event.type === "hit" && event.side === view.side) {
      vibrate(event.quality === "smash" ? [30, 30, 50] : 30);
    } else if (event.type === "point") {
      vibrate(event.side === view.side ? [60, 40, 90] : 160);
    }
  }, [lastEvent, view.side]);

  const byId = new Map(players.map((p) => [p.id, p]));
  const opponent = view.opponentId ? byId.get(view.opponentId) : undefined;
  const seconds = left !== null ? Math.ceil(left / 1000) : null;

  if (view.status === "spectator") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-7xl">
          <Icon name="paddle" />
        </div>
        <p className="text-2xl font-black">Assistindo à partida</p>
        <p className="text-white/85">Você entra na próxima rodada.</p>
      </div>
    );
  }

  let text = "Segure firme e acompanhe a TV.";
  let tone = "text-white/80";
  if (view.paused) {
    text = "Pausado: esperando alguém voltar";
  } else if (view.phase === "ready") {
    text = `Prepare-se… ${seconds ?? ""}`;
  } else if (view.phase === "serving" || view.phase === "toss") {
    if (view.canServe) {
      text = "Sua vez de sacar: toque na tela";
      tone = "text-pop-yellow";
    } else if (view.phase === "toss") {
      text = "Bola no ar!";
    } else {
      text = "Adversário vai sacar…";
    }
  } else if (view.phase === "rally") {
    text = view.incoming ? "Vem a bola!" : "Bola do adversário…";
    tone = view.incoming ? "text-pop-cyan" : "text-white/80";
  } else if (view.phase === "point") {
    text = view.wonLastPoint ? "Ponto seu!" : "Ponto do adversário";
    tone = view.wonLastPoint ? "text-pop-yellow" : "text-rose-300";
  } else if (view.phase === "final") {
    text = view.status === "won" ? "Você venceu!" : "Você perdeu";
    tone = view.status === "won" ? "text-pop-yellow" : "text-white/80";
  }
  const reason =
    view.phase === "point" && view.lastPointReason ? REASON_TEXT[view.lastPointReason] : null;

  const begin = async () => {
    await start();
    sendInput({ type: "recalibrate" });
  };

  return (
    <div className="controls flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-2xl font-black">
        <span className="flex items-center gap-2" style={{ color: me.color }}>
          <InlineAvatar player={me} /> {view.myScore}
        </span>
        <span className="flex flex-col items-center text-sm font-bold text-white/80">
          <span>{view.side === null ? "" : `Jogador ${view.side + 1}`}</span>
          <span>até {view.pointsToWin}</span>
        </span>
        <span className="flex items-center gap-2 text-white/85">
          {view.oppScore} {opponent && <InlineAvatar player={opponent} />}
        </span>
      </div>

      <div
        className={cn(
          "controls flex min-h-0 flex-1 select-none flex-col items-center justify-center gap-4 rounded-3xl bg-ink-2/75 px-2 text-center",
          view.canServe && "bg-pop-yellow/20",
        )}
        onPointerDown={(event) => {
          if (view.canServe) {
            sendInput({ type: "serve" });
            vibrate(15);
          }
          padHandlers.onPointerDown(event);
        }}
        onPointerMove={padHandlers.onPointerMove}
        onPointerUp={padHandlers.onPointerUp}
        onPointerCancel={padHandlers.onPointerCancel}
      >
        {started ? (
          <TiltIndicator tilt={tilt} color={me.color} />
        ) : (
          <span className="text-8xl">
            <Icon name="paddle" />
          </span>
        )}
        <p aria-live="polite" className={cn("text-3xl font-black", tone)}>
          {text}
        </p>
        {reason && <p className="text-lg font-bold text-white/85">{reason}</p>}
        {view.phase === "rally" && view.hits > 3 && (
          <p className="text-sm font-bold text-white/80">Troca de {view.hits} bolas</p>
        )}
        {!started && (
          <p className="px-4 text-base font-bold text-white/85">
            Segure o celular em pé na frente do corpo, tela virada para você (esse é o centro da
            mesa), e toque em Começar. Incline a ponta de cima para os lados para mover a raquete e
            leve a ponta para a frente para bater.
          </p>
        )}
        {status === "pad" && orientation.padReason && (
          <p className="px-4 text-sm text-white/80">{PAD_REASON_TEXT[orientation.padReason]}</p>
        )}
      </div>

      {!started ? (
        <BigButton disabled={!playing} onClick={() => void begin()} className="min-h-24 text-3xl">
          Começar
        </BigButton>
      ) : (
        <BigButton
          onPointerDown={(event) => event.stopPropagation()}
          onClick={recalibrate}
          className="min-h-16 text-2xl"
        >
          <Icon name="target" /> Recalibrar
        </BigButton>
      )}
    </div>
  );
}
