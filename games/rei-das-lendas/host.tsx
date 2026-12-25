"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { InlineAvatar, useEventSound } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { allArtUrls } from "./art";
import { Board } from "./host-board";
import { PickScreen } from "./host-pick";
import { Market } from "./host-market";
import { Final, ResolutionSummary } from "./host-result";
import { Backdrop, LookStyles } from "./look";
import { DiceTray } from "./host-tray";
import { AbsentBanner } from "./host-absent";
import { YieldBanner } from "./host-yield";
import type { HostView, Resolution } from "./types";
import { isGameEvent } from "./types";

/** How long the resolution summary stays on screen, and how long a die shakes. */
const SUMMARY_MS = 2_500;
const ROLLING_MS = 650;

/** In `cqw` of the board, where the dice are drawn. */
const SIZE_VARS = { "--die": "5.2cqw" } as CSSProperties;

export default function ReiDasLendasHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const [rolling, setRolling] = useState<ReadonlySet<number>>(new Set());
  const [summary, setSummary] = useState<Resolution | null>(null);
  const seenEvent = useRef<number | null>(null);
  const seenSeq = useRef<number | null>(view.lastResolution?.seq ?? null);

  // Load the art once, so creatures, dice and cards do not pop in during the match.
  useEffect(() => {
    for (const url of allArtUrls()) new Image().src = url;
  }, []);

  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    switch (event.type) {
      case "pick_open":
        return "whoosh";
      case "picked":
        return "point";
      case "rolled":
        return "dice";
      case "resolved":
        return event.resolution.hits.length > 0 ? "hit" : null;
      case "entered":
        return "door";
      case "yield_asked":
        return "turn";
      case "eliminated":
        return "death";
      case "bought":
        return "coin";
      case "turn_start":
        return "turn";
      case "game_over":
        return "win";
      default:
        return null;
    }
  });

  // Start the shake on a new "rolled" event. The stop timer lives in its own effect (keyed by the
  // shake itself): a following event (e.g. "resolved" right after the last roll) must not cancel it.
  useEffect(() => {
    if (!lastEvent || seenEvent.current === lastEvent.key) return;
    seenEvent.current = lastEvent.key;
    const event = lastEvent.event;
    if (!isGameEvent(event) || event.type !== "rolled") return;
    setRolling(new Set(event.rolledIndexes));
  }, [lastEvent]);
  useEffect(() => {
    if (rolling.size === 0) return;
    const timer = window.setTimeout(() => setRolling(new Set()), ROLLING_MS);
    return () => window.clearTimeout(timer);
  }, [rolling]);

  // Every sync brings a new `lastResolution` object: react to its `seq` only.
  const resolution = view.lastResolution;
  const resolutionSeq = resolution?.seq ?? null;
  useEffect(() => {
    if (!resolution || seenSeq.current === resolution.seq) return;
    seenSeq.current = resolution.seq;
    setSummary(resolution);
  }, [resolutionSeq]); // keyed by seq on purpose (the object changes on every sync)
  useEffect(() => {
    if (!summary) return;
    const timer = window.setTimeout(() => setSummary(null), SUMMARY_MS);
    return () => window.clearTimeout(timer);
  }, [summary]);

  if (view.phase === "final") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        <LookStyles />
        <Backdrop />
        <Final view={view} byId={byId} />
      </div>
    );
  }

  if (view.phase === "picking" && view.pick) {
    return (
      <>
        <LookStyles />
        <Backdrop />
        <PickScreen view={view} pick={view.pick} byId={byId} />
      </>
    );
  }

  const turnPlayer = byId.get(view.turnId);

  return (
    // Fixed height (screen minus the room header): the page never scrolls.
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-0 gap-[1rem]" style={SIZE_VARS}>
      <LookStyles />
      <Backdrop />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-[0.7rem]">
        <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size]">
          <Board view={view} byId={byId} resolution={summary}>
            {view.absent && <AbsentBanner absent={view.absent} />}
            {/* One thing at a time over the stairs: the choice, the result or the dice. */}
            {view.phase === "yield" && view.pendingYield ? (
              <YieldBanner pending={view.pendingYield} byId={byId} />
            ) : summary ? (
              <ResolutionSummary resolution={summary} byId={byId} />
            ) : (
              <DiceTray
                dice={view.dice}
                rollsUsed={view.rollsUsed}
                rollsMax={view.rollsMax}
                rollingIndexes={rolling}
                preview={view.preview}
              />
            )}
          </Board>
        </div>
        <div className="flex h-[3.4rem] shrink-0 items-center gap-[1rem] text-[1.5rem] text-white">
          {turnPlayer && (
            <span
              className="inline-flex h-full shrink-0 items-center gap-[0.5rem] rdl-plateTurn relative px-[1.6rem] text-amber-300 [--frame:1.1rem]"
              role="status"
            >
              <InlineAvatar player={turnPlayer} /> Vez de {turnPlayer.name}
            </span>
          )}
          {view.feed.length > 0 && (
            <span className="flex h-full min-w-0 flex-1 items-center rdl-strip relative px-[2.6rem] [--frame:2rem]">
              <span className="truncate">{view.feed.slice(-2).join(" · ")}</span>
            </span>
          )}
        </div>
      </div>
      <Market view={view} />
    </div>
  );
}
