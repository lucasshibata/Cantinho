"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast, usePreloadArt } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { ALL_ART } from "./art";
import { Decide } from "./controller-decide";
import { Awards, Final, Spectator } from "./controller-end";
import { Header } from "./controller-header";
import { useLockedSend, useTapGuard, vibrate } from "./controller-hooks";
import { Journey, type Tab } from "./controller-journey";
import { LeaderPlay } from "./controller-leader";
import { attentionKey, leaderLabel, turnText } from "./controller-logic";
import { Move } from "./controller-move";
import { Pick } from "./controller-pick";
import { Sheet, nameIn } from "./controller-ui";
import { Watch } from "./controller-watch";
import { INK, PAPER, Scenery } from "./look";
import { isGameEvent, type Input, type Outcome, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

/** The last thing that happened, kept on screen while the next player thinks. */
function useLastOutcome(outcome: Outcome | null): Outcome | null {
  const [last, setLast] = useState(outcome);
  if (outcome && outcome.seq !== last?.seq) setLast(outcome);
  return outcome ?? last;
}

export default function AndarilhosController({ view, me, players, sendInput, lastEvent }: Props) {
  usePreloadArt(ALL_ART);
  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejection = event?.type === "rejected" && event.playerId === me.id ? event.message : null;
  const toastKey = lastEvent?.key ?? 0;
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);
  const { send, locked } = useLockedSend(view, rejection ? toastKey : null, sendInput);
  const guard = useTapGuard(`${view.phase}:${view.stepSeq}:${view.turnId ?? ""}`);
  const last = useLastOutcome(view.outcome);

  const attention = attentionKey(view, me.id);
  useEffect(() => {
    if (attention) vibrate([150, 80, 150]);
  }, [attention]);
  // The sheet closes by itself when my turn starts, so it never hides it.
  const [sheet, setSheet] = useState<{ tab: Tab; attention: string | null } | null>(null);
  const openTab = sheet && (attention === null || sheet.attention === attention) ? sheet.tab : null;

  const nameOf = nameIn(players);
  const seat = view.spectator ? undefined : view.seats.find((s) => s.playerId === me.id);
  const label = leaderLabel(view, me.id, nameOf);
  const myMove = view.phase === "move" && view.moves.length > 0;
  const myDecision = view.phase === "decide" && view.canDecide && view.decision !== null;

  const body = () => {
    if (view.phase === "final") return <Final view={view} meId={me.id} players={players} />;
    if (!seat) return <Spectator view={view} players={players} />;
    if (view.phase === "pick") return <Pick view={view} meId={me.id} players={players} locked={locked} send={send} />;
    if (view.phase === "awards") return <Awards award={view.award} meId={me.id} players={players} />;
    if (myMove) return <Move key={`move-${view.stepSeq}`} view={view} meId={me.id} players={players} locked={locked} send={send} />;
    if (myDecision && view.decision) return <Decide key={`decide-${view.stepSeq}`} decision={view.decision} me={seat} locked={locked} send={send} />;
    return <Watch view={view} meId={me.id} players={players} last={last} />;
  };

  return (
    <div
      className="relative -mx-3 flex min-h-0 flex-1 touch-manipulation flex-col gap-2 rounded-2xl p-2"
      style={{ background: PAPER, color: INK }}
      onClickCapture={guard}
    >
      <Scenery dim />
      {seat && <Header seat={seat} name={me.name} turn={turnText(view, me.id, nameOf)} onOpen={() => setSheet({ tab: "me", attention })} />}
      {body()}
      {label && <LeaderPlay key={`leader-${view.stepSeq}`} label={label} locked={locked} onConfirm={() => send({ type: "auto_play" })} />}
      {openTab && seat && (
        <Sheet title="Minha viagem" onClose={() => setSheet(null)}>
          <Journey seats={view.seats} meId={me.id} players={players} initial={openTab} />
        </Sheet>
      )}
      <Toast toastKey={toastKey} message={toastKey === dismissedKey ? null : rejection} onDismiss={dismiss} />
    </div>
  );
}
