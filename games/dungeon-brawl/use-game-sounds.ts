"use client";

import { playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef } from "react";
import type { KeyedEvent } from "./anim";
import { SOUND_URLS, phoneSoundsFor, soundsFor } from "./sounds";

/**
 * Plays the sounds of each new event; consequences sent in the same burst wait for their turn.
 * On the TV everything sounds; on a phone (`me`) only what concerns its player.
 */
export function useGameSounds(
  event: KeyedEvent | null,
  players: readonly { id: string; level: number }[],
  me?: string,
): void {
  usePreloadClips(SOUND_URLS);
  const seen = useRef<number | null>(null);
  /** When (`performance.now()`) the next consequence may sound. */
  const freeAt = useRef(0);
  /** Last known level of each player, to tell up from down. */
  const levels = useRef(new Map<string, number>());
  useEffect(() => {
    if (!event || seen.current === event.key) return;
    seen.current = event.key;
    const e = event.event;
    const now = performance.now();
    const before = e.type === "level_changed" ? (levels.current.get(e.playerId) ?? 1) : 1;
    const wait = Math.max(0, freeAt.current - now) / 1000;
    const plan = me === undefined ? soundsFor(e, wait, before) : phoneSoundsFor(e, me, wait, before);
    freeAt.current = now + plan.hold * 1000;
    if (e.type === "level_changed") levels.current.set(e.playerId, e.level);
    for (const clip of plan.clips) playClip(clip);
  }, [event, me]);
  useEffect(() => {
    for (const p of players) levels.current.set(p.id, p.level);
  }, [players]);
}
