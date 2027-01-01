"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast, usePreloadArt } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { ALL_ART } from "./art";
import { Playing } from "./controller-playing";
import { buzzFor, type BuzzMemory } from "./controller-logic";
import { Result } from "./controller-result";
import { Setup } from "./controller-setup";
import { TauntSheet } from "./controller-taunts";
import { Backdrop } from "./look";
import { RulesSheet } from "./rules-sheet";
import { isGameEvent, type Input, type PlayerView } from "./types";

function useBuzz(view: PlayerView) {
  const memory = useRef<BuzzMemory | null>(null);
  useEffect(() => {
    const next = buzzFor(memory.current, view);
    memory.current = next.memory;
    // iOS Safari has no vibration: it is only an extra.
    if (next.pattern && typeof navigator.vibrate === "function") navigator.vibrate(next.pattern);
  }, [view]);
}

export default function TrucoController({ view, me, sendInput, lastEvent }: ControllerViewProps<PlayerView, Input>) {
  useBuzz(view);
  usePreloadArt(ALL_ART);
  const [sheet, setSheet] = useState<"rules" | "taunts" | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejected = event?.type === "rejected" && event.playerId === me.id && lastEvent?.key !== dismissedKey;
  const toastKey = lastEvent?.key ?? 0;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);
  const close = useCallback(() => setSheet(null), []);
  const help = () => setSheet("rules");

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation select-none flex-col gap-2 text-white">
      <Backdrop phone />
      {view.phase === "setup" ? (
        <Setup view={view} sendInput={sendInput} onHelp={help} />
      ) : view.phase === "final" ? (
        <Result view={view} sendInput={sendInput} />
      ) : (
        <Playing view={view} sendInput={sendInput} onHelp={help} onTaunt={() => setSheet("taunts")} />
      )}
      {sheet === "rules" && <RulesSheet options={view.options} onClose={close} />}
      {sheet === "taunts" && view.tauntWaitMs !== null && <TauntSheet view={view} sendInput={sendInput} onClose={close} />}
      <Toast toastKey={toastKey} message={rejected && event.type === "rejected" ? event.message : null} onDismiss={dismiss} />
    </div>
  );
}
