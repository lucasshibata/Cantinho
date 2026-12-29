"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { useEffect, useState } from "react";
import { Final } from "./host-final";
import { enqueue, noticeMs } from "./host-logic";
import { Notice } from "./host-notice";
import { Feed, SidePanel } from "./host-panel";
import { Setup } from "./host-setup";
import { MapView } from "./map-view";
import type { HostView, LogEntry } from "./types";
import { cueFor, useGameSounds } from "./use-game-sounds";
import { useLogFeed } from "./use-log-feed";

/** What is being animated: the queue of notices (survivors) and the events of the horde step. */
function useAnimations(view: HostView) {
  const [queue, setQueue] = useState<LogEntry[]>([]);
  const [horde, setHorde] = useState<{ stepSeq: number; events: LogEntry[] }>({
    stepSeq: -1,
    events: [],
  });
  const play = useGameSounds(view);

  useLogFeed(view.log, (fresh) => {
    const inHorde = view.phase === "horde";
    if (inHorde) setHorde({ stepSeq: view.stepSeq, events: fresh });
    else setQueue((current) => enqueue(current, fresh));
    // Attacks sound when their popup shows up; the others at once, each kind of sound once.
    const cues = fresh.filter((e) => inHorde || e.type !== "attacked").map(cueFor);
    for (const cue of new Set(cues)) if (cue) play(cue);
  });

  const head = view.phase === "survivors" ? (queue[0] ?? null) : null;
  // The queue only lives during the survivors phase.
  useEffect(() => {
    if (view.phase === "horde") setQueue([]);
  }, [view.phase]);

  const waiting = queue.length;
  const headSeq = head?.seq;
  useEffect(() => {
    if (!head) return;
    if (head.type === "attacked") play("hit");
    const timer = setTimeout(() => setQueue((current) => current.slice(1)), noticeMs(waiting - 1));
    return () => clearTimeout(timer);
    // Only a new head restarts the timer: what arrives behind it must not.
  }, [headSeq]);

  const events = view.phase === "horde" && horde.stepSeq === view.stepSeq ? horde.events : [];
  return { notice: head, horde: events };
}

export default function UltimaSireneHost({ view, players }: HostViewProps<HostView>) {
  const { notice, horde } = useAnimations(view);

  if (view.phase === "setup") return <Setup view={view} players={players} />;
  if (view.phase === "final") return <Final view={view} players={players} />;

  return (
    <div className="flex h-[calc(100dvh-9.25rem)] min-h-0 items-stretch gap-[1rem] text-white">
      <div className="relative flex min-w-0 flex-1 flex-col gap-[0.5rem]">
        <MapView view={view} players={players} horde={horde} notice={notice} />
        <Feed view={view} players={players} />
        {notice && <Notice notice={notice} players={players} />}
      </div>
      <SidePanel view={view} players={players} />
    </div>
  );
}
