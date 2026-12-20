"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { parrotArt, type ParrotPose } from "./art";
import type { HostView } from "./types";

/** Sem sorteio e sem automático por tanto tempo, o papagaio dorme. */
export const PARROT_SLEEP_MS = 40_000;

interface PoseInput {
  spinning: boolean;
  speaking: boolean;
  idle: boolean;
  view: HostView;
}

/** Escolhe a pose do Papagaio Locutor pelo que está acontecendo (só apresentação). */
export function parrotPoseFor({ spinning, speaking, idle, view }: PoseInput): ParrotPose {
  const shown = view.checks.find((c) => c.result === "win") ?? view.checks[view.checks.length - 1];
  if (shown?.result === "win") return "bingo";
  if (shown?.result === "not_yet") return "ainda-nao";
  if (spinning) return "manivela";
  if (speaking) return "anuncia";
  if (view.near.length > 0 || view.paperNear.length > 0) return "suspense";
  if (idle) return "dormindo";
  return "parado";
}

/** true quando nada acontece há `PARROT_SLEEP_MS` (sem sorteio novo, sem automático, sem conferência). */
export function useIdle(view: HostView): boolean {
  const [idle, setIdle] = useState(false);
  const { auto } = view.controls;
  const count = view.drawn.length;
  const checks = view.checks.length;
  useEffect(() => {
    setIdle(false);
    if (auto) return;
    const timer = window.setTimeout(() => setIdle(true), PARROT_SLEEP_MS);
    return () => window.clearTimeout(timer);
  }, [auto, count, checks, view.phase]);
  return idle;
}

/** Papagaio Locutor. As 8 poses têm a mesma caixa: só o `src` muda (todas pré-carregadas). */
export function Parrot({ pose, className }: { pose: ParrotPose; className?: string }) {
  return (
    <img
      src={parrotArt(pose)}
      alt=""
      draggable={false}
      className={cn("aspect-[231/251] select-none", pose !== "dormindo" && "bingo-sway", className)}
    />
  );
}
