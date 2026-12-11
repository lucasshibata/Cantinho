"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import { AIM_LIMIT } from "./rules";
import { useCountdown } from "./use-countdown";
import { useMotionThrow, type MotionThrow } from "./use-motion-throw";
import { isGameEvent } from "./types";
import type { Input, PlayerView, ResultKind } from "./types";

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

/** Holds shorter than this are taps, not throws. */
const MIN_HOLD_MS = 250;
/** Aim updates sent to the TV at most this often. */
const AIM_SEND_MS = 100;
/** Speed of the on-screen power meter used when the phone has no motion sensor. */
const METER_PERIOD_MS = 1_400;

const RESULT_TEXT: Record<ResultKind, string> = {
  strike: "STRIKE!",
  spare: "Spare!",
  gutter: "Canaleta",
  miss: "Não pegou nenhum",
  pins: "",
};

function resultText(kind: ResultKind, pins: number): string {
  return kind === "pins" ? `${pins} ${pins === 1 ? "pino" : "pinos"}` : RESULT_TEXT[kind];
}

/** Strip that stands for the lane: drag to place the ball. */
function AimPad({ aim, onAim, color }: { aim: number; onAim(x: number): void; color: string }) {
  const place = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    onAim(Math.min(AIM_LIMIT, Math.max(-AIM_LIMIT, (ratio * 2 - 1) * AIM_LIMIT * 1.15)));
  };
  return (
    <div
      className="controls relative h-20 w-full select-none overflow-hidden rounded-2xl border-4 border-white/20 bg-amber-900/60"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event);
      }}
      onPointerMove={(event) => {
        if (event.buttons > 0) place(event);
      }}
      role="slider"
      aria-label="Posição da bola"
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Number(aim.toFixed(2))}
    >
      <div className="absolute inset-y-0 left-0 w-[8%] bg-black/50" />
      <div className="absolute inset-y-0 right-0 w-[8%] bg-black/50" />
      {[-0.6, -0.3, 0, 0.3, 0.6].map((mark) => (
        <div
          key={mark}
          className="absolute top-3 h-0 w-0 -translate-x-1/2 border-x-[0.5rem] border-b-[0.9rem] border-x-transparent border-b-white/25"
          style={{ left: `${50 + mark * 45}%` }}
        />
      ))}
      <div
        className="absolute top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/70 shadow-lg"
        style={{ left: `${50 + (aim / AIM_LIMIT) * 43.5}%`, backgroundColor: color }}
      />
      <p className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-xs font-bold text-white/80">
        arraste para mirar
      </p>
    </div>
  );
}

/** Force of the swing (sensor) or the oscillating power (no sensor), written in rAF. */
function PowerMeter({
  holding,
  motion,
  powerRef,
}: {
  holding: boolean;
  motion: MotionThrow;
  powerRef: { current: number };
}) {
  const bar = useRef<HTMLDivElement>(null);
  const sensing = motion.status === "active";
  useEffect(() => {
    let frame = 0;
    const started = performance.now();
    const loop = () => {
      let level = 0;
      if (sensing) level = Math.min(1, motion.levelRef.current / 20);
      else if (holding) {
        const phase = ((performance.now() - started) % METER_PERIOD_MS) / METER_PERIOD_MS;
        level = 1 - Math.abs(phase * 2 - 1);
        powerRef.current = Math.max(0.12, level);
      }
      if (bar.current) {
        bar.current.style.width = `${level * 100}%`;
        bar.current.style.backgroundColor = level > 0.75 ? "#b6ff3b" : "#00e5ff";
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [holding, sensing, motion.levelRef, powerRef]);
  return (
    <div className="h-4 w-full overflow-hidden rounded-full bg-ink-2/85" aria-hidden="true">
      <div ref={bar} className="h-full rounded-full" />
    </div>
  );
}

const SPINS = [
  { label: "↶ Esquerda", value: -0.7 },
  { label: "Reta", value: 0 },
  { label: "Direita ↷", value: 0.7 },
] as const;

export default function BowlingController({
  view,
  me,
  players,
  sendInput,
  lastEvent,
}: ControllerViewProps<PlayerView, Input>) {
  const [aim, setAim] = useState(0);
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [fallbackSpin, setFallbackSpin] = useState(0);
  const heldSince = useRef<number | null>(null);
  const powerRef = useRef(0.5);
  const lastAimSent = useRef({ at: 0, value: 0 });
  const lastKey = useRef<number | null>(null);
  const left = useCountdown(view.remainingMs, view.phase);

  const motion = useMotionThrow(view.isMyTurn);

  // A new turn starts with the ball in the middle (the server does the same).
  useEffect(() => {
    setAim(0);
    setHolding(false);
    setHint(null);
    heldSince.current = null;
  }, [view.isMyTurn, view.turnPlayerId]);

  useEffect(() => {
    if (!lastEvent || lastKey.current === lastEvent.key) return;
    lastKey.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event) || event.type !== "result" || event.playerId !== me.id) return;
    vibrate(event.kind === "strike" ? [80, 50, 80, 50, 160] : event.kind === "gutter" ? 220 : 60);
  }, [lastEvent, me.id]);

  const moveAim = (value: number) => {
    setAim(value);
    const now = performance.now();
    const sent = lastAimSent.current;
    if (now - sent.at >= AIM_SEND_MS && value !== sent.value) {
      lastAimSent.current = { at: now, value };
      sendInput({ type: "aim", x: value });
    }
  };

  const startHold = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    motion.begin();
    heldSince.current = performance.now();
    setHint(null);
    setHolding(true);
    vibrate(15);
  };

  const endHold = () => {
    const since = heldSince.current;
    heldSince.current = null;
    setHolding(false);
    if (since === null || !view.isMyTurn) return;
    if (performance.now() - since < MIN_HOLD_MS) {
      setHint("Segure o botão, balance o celular e solte!");
      return;
    }
    const reading = motion.end();
    sendInput({
      type: "throw",
      aim,
      power: reading ? reading.power : powerRef.current,
      spin: reading ? reading.spin : fallbackSpin,
    });
    vibrate(40);
  };

  const byId = new Map(players.map((p) => [p.id, p]));
  const turnPlayer = view.turnPlayerId ? byId.get(view.turnPlayerId) : undefined;
  const winners = view.winnerIds.map((id) => byId.get(id)).filter((p) => p !== undefined);
  const seconds = left !== null ? Math.ceil(left / 1000) : null;
  const sensing = motion.status === "active";

  if (view.status === "spectator") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-7xl"><Icon name="bowling" /></div>
        <p className="text-2xl font-black">Assistindo à partida</p>
        <p className="text-white/85">Você entra na próxima rodada.</p>
      </div>
    );
  }

  const last = view.lastResult;
  const lastOwner = last ? byId.get(last.playerId) : undefined;
  const showResult = last !== null && view.phase === "result";

  let banner: string;
  if (view.phase === "ready") banner = `Prepare-se… ${seconds ?? ""}`;
  else if (view.phase === "final") {
    banner =
      view.status === "won"
        ? view.playerCount > 1
          ? "Você venceu!"
          : `${view.total} pontos!`
        : `${view.rank}º lugar`;
  } else if (view.isMyTurn) banner = holding ? "Balance e solte!" : "Sua vez!";
  else if (view.phase === "rolling") banner = "Lá vai a bola…";
  else if (turnPlayer) banner = `Vez de ${turnPlayer.name}`;
  else banner = "Aguarde…";

  return (
    <div className="controls flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-lg font-black">
        <span className="flex items-center gap-2" style={{ color: me.color }}>
          <InlineAvatar player={me} /> {view.total} pts
        </span>
        <span className="text-sm font-bold text-white/80">
          Frame {view.frame}/10 · bola {view.ball}
        </span>
        {view.playerCount > 1 && <span className="text-white/85">{view.rank}º</span>}
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 rounded-3xl bg-ink-2/75 px-3 text-center">
        {!view.isMyTurn && turnPlayer && view.phase !== "final" && (
          <InlineAvatar player={turnPlayer} className="scale-150" />
        )}
        <p
          aria-live="polite"
          className={cn("text-3xl font-black", view.isMyTurn ? "text-pop-yellow" : "text-white")}
        >
          {banner}
        </p>
        {showResult && last && (
          <p
            key={last.playerId + last.kind + last.pins}
            className="animate-pop-in text-2xl font-black text-pop-lime"
          >
            {lastOwner && lastOwner.id !== me.id ? `${lastOwner.name}: ` : ""}
            {resultText(last.kind, last.pins)}
          </p>
        )}
        {view.phase === "final" && winners.length > 0 && view.playerCount > 1 && (
          <p className="text-lg font-bold text-white/85">
            {winners.map((w) => w.name).join(" e ")} {winners.length === 1 ? "venceu" : "empataram"}
          </p>
        )}
        {view.isMyTurn && (
          <p className="text-sm font-bold text-white/80">
            {view.standingCount} {view.standingCount === 1 ? "pino em pé" : "pinos em pé"}
            {seconds !== null && seconds <= 10 ? ` · ${seconds}s` : ""}
          </p>
        )}
      </div>

      {view.isMyTurn && (
        <div className="flex flex-col gap-3">
          <AimPad aim={aim} onAim={moveAim} color={me.color} />

          {motion.status === "needs-permission" && (
            <BigButton variant="secondary" onClick={() => void motion.requestPermission()}>
              <Icon name="phone" /> Ativar o movimento
            </BigButton>
          )}
          {!sensing && motion.status !== "needs-permission" && motion.status !== "checking" && (
            <div className="flex flex-col gap-2">
              <p className="text-center text-sm text-white/80">
                {motion.status === "insecure"
                  ? "O sensor de movimento só funciona em HTTPS. Use o medidor de força."
                  : "Sem sensor de movimento. Solte quando o medidor estiver alto!"}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {SPINS.map((spin) => (
                  <button
                    key={spin.value}
                    type="button"
                    onClick={() => setFallbackSpin(spin.value)}
                    className={cn(
                      "min-h-12 rounded-xl text-sm font-extrabold",
                      fallbackSpin === spin.value ? "bg-violet-500" : "bg-ink-2/85",
                    )}
                  >
                    {spin.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <PowerMeter holding={holding} motion={motion} powerRef={powerRef} />
          {hint && <p className="text-center text-sm font-bold text-pop-yellow">{hint}</p>}
          <BigButton
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            onContextMenu={(event) => event.preventDefault()}
            className={cn(
              "controls min-h-24 text-2xl",
              holding && "translate-y-1.5 bg-pop-lime text-black",
            )}
          >
            {holding ? "Solte para jogar!" : "Segure, balance e solte"}
          </BigButton>
        </div>
      )}
    </div>
  );
}
