"use client";

import { Icon } from "@party-games/ui";
import { type ReactNode, useEffect, useState } from "react";
import { isGameEvent, type GameEvent } from "./types";

/** Keyframes used by host and controller (scoped names, honors reduced motion globally). */
export function DungeonStyles() {
  return (
    <style>{`
@keyframes db-flip { from { transform: perspective(60rem) rotateY(90deg) scale(0.8); opacity: 0 } to { transform: perspective(60rem) rotateY(0) scale(1); opacity: 1 } }
@keyframes db-shake { 0%,100% { transform: translate(0,0) rotate(0) } 20% { transform: translate(-6px,3px) rotate(-12deg) } 40% { transform: translate(6px,-3px) rotate(10deg) } 60% { transform: translate(-4px,2px) rotate(-8deg) } 80% { transform: translate(4px,-2px) rotate(6deg) } }
@keyframes db-pop { 0% { transform: scale(1) } 40% { transform: scale(1.35) } 100% { transform: scale(1) } }
@keyframes db-death { 0% { filter: none } 30% { filter: grayscale(1) brightness(0.6); transform: translateX(-6px) } 60% { transform: translateX(6px) } 100% { filter: grayscale(1) brightness(0.7); transform: none } }
@keyframes db-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(255,214,10,0.0) } 50% { box-shadow: 0 0 1.5rem 0.3rem rgba(255,214,10,0.7) } }
@keyframes db-door-shut { 0% { transform: none } 8% { transform: translateX(-6px) } 16% { transform: translateX(6px) } 24% { transform: translateX(-4px) } 32% { transform: none; opacity: 1 } 33%,100% { opacity: 0 } }
@keyframes db-door { 0%,32% { transform: none; opacity: 0 } 33% { transform: scale(0.9); opacity: 1 } 60% { opacity: 1 } 100% { transform: translate(70%, -60%) rotate(75deg) scale(1.3); opacity: 0 } }
@keyframes db-dust { 0%,32% { transform: scale(0.3); opacity: 0 } 45% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.35); opacity: 0 } }
@keyframes db-boot { 0% { transform: translateX(-110%) rotate(25deg); opacity: 0 } 15% { opacity: 1 } 32% { transform: translateX(0) rotate(-8deg) } 42% { transform: translateX(-20%) rotate(4deg) } 60% { opacity: 1 } 100% { transform: translateX(-80%) rotate(15deg); opacity: 0 } }
@keyframes db-burst { 0%,28% { transform: scale(0); opacity: 0 } 38% { transform: scale(1.35); opacity: 1 } 60% { opacity: 1 } 80%,100% { transform: scale(1.5); opacity: 0 } }
@keyframes db-fade-out { 0%,78% { opacity: 1 } 100% { opacity: 0 } }
@keyframes db-tumble { 0% { transform: rotate(0) translateY(0) } 25% { transform: rotate(95deg) translateY(-1.2em) } 50% { transform: rotate(185deg) translateY(0) } 75% { transform: rotate(275deg) translateY(-0.5em) } 100% { transform: rotate(360deg) translateY(0) } }
.db-flip { animation: db-flip 0.6s ease-out both; animation-delay: var(--db-flip-delay, 0s) }
.db-door-shut { animation: db-door-shut 1.2s linear both }
.db-door { animation: db-door 1.2s ease-in both }
.db-dust { animation: db-dust 1.2s ease-out both }
.db-boot { animation: db-boot 1.2s ease-out both }
.db-burst { animation: db-burst 1.2s ease-out both }
.db-fade-out { animation: db-fade-out var(--db-fade-ms, 1400ms) linear both }
.db-tumble { animation: db-tumble 0.45s linear infinite }
.db-shake { animation: db-shake 0.8s ease-in-out infinite }
.db-pop { animation: db-pop 0.6s ease-out both }
.db-death { animation: db-death 1.2s ease-out both }
.db-glow { animation: db-glow 1.6s ease-in-out infinite }
`}</style>
  );
}

export type KeyedEvent = { key: number; event: GameEvent };

/** Validated last event (null when none or unknown). */
export function toKeyedEvent(last: { key: number; event: unknown } | null): KeyedEvent | null {
  if (!last || !isGameEvent(last.event)) return null;
  return { key: last.key, event: last.event };
}

/** Event key when the last event is of `type` and concerns `playerId`; else null. */
export function eventKeyFor(
  last: KeyedEvent | null,
  type: GameEvent["type"],
  playerId: string,
): number | null {
  if (!last || last.event.type !== type) return null;
  const event = last.event;
  return "playerId" in event && event.playerId === playerId ? last.key : null;
}

const DIE_ICONS = ["dice", "die1", "die2", "die3", "die4", "die5", "die6"] as const;

export function dieFace(n: number): ReactNode {
  return <Icon name={DIE_ICONS[Math.min(6, Math.max(1, Math.round(n)))] ?? "dice"} />;
}

/** Duration of the tumbling part of a die roll, before the face is revealed. */
export const DIE_ROLL_MS = 1100;

/**
 * A die that tumbles through faces for DIE_ROLL_MS, then lands on `die` and shows `children` (the result).
 * Pure presentation: the server already rolled. Mount with a new `key` for every roll.
 */
export function RollingDie({ die, className, children }: { die: number; className?: string; children?: ReactNode }) {
  const [face, setFace] = useState(1);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    let tick = 0;
    const spin = setInterval(() => {
      tick++;
      setFace((tick % 6) + 1);
    }, 90);
    const stop = setTimeout(() => {
      clearInterval(spin);
      setLanded(true);
    }, DIE_ROLL_MS);
    return () => {
      clearInterval(spin);
      clearTimeout(stop);
    };
  }, []);
  return (
    <span className={className}>
      <span aria-hidden className={landed ? "db-pop inline-block" : "db-tumble inline-block"}>
        {dieFace(landed ? die : face)}
      </span>
      {landed && children}
    </span>
  );
}
