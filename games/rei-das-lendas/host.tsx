"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { InlineAvatar, useEventSound } from "@party-games/ui";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ART, allArtUrls } from "./art";
import { CardView } from "./card-view";
import { Final, ResolutionSummary } from "./host-result";
import { SeatCard } from "./host-seats";
import { Spots } from "./host-spots";
import { DiceTray } from "./host-tray";
import { AbsentBanner } from "./host-absent";
import { YieldBanner } from "./host-yield";
import type { HostView, Resolution } from "./types";
import { isGameEvent } from "./types";

/** How long the resolution summary stays on screen, and how long a die shakes. */
const SUMMARY_MS = 2_500;
const ROLLING_MS = 650;

const SIZE_VARS = { "--die": "min(9dvh, 7vw)" } as CSSProperties;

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
        <Final view={view} byId={byId} />
      </div>
    );
  }

  const turnPlayer = byId.get(view.turnId);
  const cols = view.seats.length <= 3 ? view.seats.length : Math.ceil(view.seats.length / 2);

  return (
    <div className="flex flex-1 flex-col gap-3 py-2" style={SIZE_VARS}>
      <div className="flex flex-wrap items-center justify-center gap-4 text-2xl font-black uppercase tracking-wider text-white">
        <span>Rodada {view.round}</span>
        {turnPlayer && (
          <span
            className="inline-flex items-center gap-2 rounded-full bg-amber-300 px-4 text-ink"
            role="status"
          >
            <InlineAvatar player={turnPlayer} /> Vez de {turnPlayer.name}
          </span>
        )}
        <span className="inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-3">
          <img src={ART.cardBack} alt="" className="h-8 w-auto" /> Baralho {view.deckCount}
        </span>
      </div>

      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, cols)}, minmax(0, 1fr))` }}
      >
        {view.seats.map((seat) => (
          <SeatCard key={seat.playerId} seat={seat} player={byId.get(seat.playerId)} />
        ))}
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-center gap-6">
        <Spots view={view} byId={byId} />
        <div className="flex flex-col items-center gap-3">
          {view.absent && <AbsentBanner absent={view.absent} />}
          {view.phase === "yield" && view.pendingYield ? (
            <YieldBanner pending={view.pendingYield} byId={byId} />
          ) : summary ? (
            <ResolutionSummary resolution={summary} byId={byId} />
          ) : null}
          <DiceTray
            dice={view.dice}
            rollsUsed={view.rollsUsed}
            rollsMax={view.rollsMax}
            rollingIndexes={rolling}
            preview={view.preview}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-stretch justify-center gap-4">
        <div className="flex items-stretch gap-3">
          {view.market.map((slot, i) =>
            slot ? (
              <div key={slot.cardId + i} className="w-60">
                <CardView cardId={slot.cardId} cost={slot.cost} />
              </div>
            ) : (
              <div key={`empty-${i}`} className="w-60 rounded-xl bg-ink-2/60" />
            ),
          )}
        </div>
        {view.feed.length > 0 && (
          <ul className="flex max-w-md flex-col justify-end gap-0.5 rounded-xl bg-ink-2/85 p-3 text-base font-semibold text-white/90">
            {view.feed.slice(-4).map((line, i) => (
              <li key={`${i}-${line}`}>{line}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
