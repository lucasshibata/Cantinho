"use client";

import { Icon } from "@party-games/ui";
import type { ReactNode } from "react";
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
.db-flip { animation: db-flip 0.6s ease-out both }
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
