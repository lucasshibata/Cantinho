"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Fair } from "./controller-fair";
import { Header } from "./controller-header";
import { newDirected } from "./controller-logic";
import { Planning } from "./controller-planning";
import type { PhaseProps } from "./controller-props";
import { Final, Resolution } from "./controller-results";
import { Intro, Placement, Wind } from "./controller-setup";
import { StormResult, StormVote } from "./controller-storm";
import { T } from "./controller-texts";
import { Hint, Screen } from "./controller-ui";
import { SKY } from "./look";
import { RulesSheet } from "./rules-sheet";
import type { Input, PlayerView } from "./types";
import { useRequestId } from "./use-request-id";

type Props = ControllerViewProps<PlayerView, Input>;

const CSS = `
@keyframes vt-in { from { transform: scale(.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
.vt-in { animation: vt-in .35s ease-out both; }
@media (prefers-reduced-motion: reduce) { .vt-in { animation: none; } }
`;

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

/** Buzz on a new offer to me, a new phase and my placement turn (never on the first render). */
function useBuzz(view: PlayerView, meId: string): void {
  const incoming = view.mine?.fair?.incoming;
  const seen = useRef(new Set(incoming?.map((i) => i.offer.id)));
  useEffect(() => {
    const fresh = newDirected(seen.current, incoming ?? [], meId);
    for (const { offer } of incoming ?? []) seen.current.add(offer.id);
    if (fresh.length > 0) vibrate([80, 60, 80]);
  }, [incoming, meId]);

  const phase = useRef(view.phase);
  useEffect(() => {
    if (phase.current !== view.phase) vibrate(60);
    phase.current = view.phase;
  }, [view.phase]);

  const myTurn = Boolean(view.mine?.placement);
  const wasMyTurn = useRef(myTurn);
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = myTurn;
  }, [myTurn]);
}

function PhaseScreen(props: PhaseProps) {
  switch (props.view.phase) {
    case "intro":
      return <Intro {...props} />;
    case "placement":
      return <Placement {...props} />;
    case "wind":
      return <Wind {...props} />;
    case "fair":
      if (props.view.mine) return <Fair {...props} />;
      break;
    case "planning":
      if (props.view.mine) return <Planning {...props} />;
      break;
    case "resolution":
    case "round_end":
      return <Resolution {...props} />;
    case "storm_vote":
      return <StormVote {...props} />;
    case "storm_result":
      return <StormResult {...props} />;
    case "final":
      return <Final {...props} />;
  }
  return (
    <Screen>
      <Hint>{T.lookAtTv}</Hint>
    </Screen>
  );
}

export default function VentaniaController({ view, me, players, sendInput }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  // What the server answers to: my private part and the phase.
  const sender = useRequestId(`${view.phaseSeq}|${JSON.stringify(view.mine)}`, sendInput);
  const colors = Object.fromEntries(players.map((p) => [p.id, p.color]));
  useBuzz(view, me.id);

  // A notice that was already there when the page loaded is not shown again.
  const notice = view.mine?.notice ?? null;
  const [dismissed, setDismissed] = useState(notice?.id ?? 0);
  const noticeId = notice?.id ?? 0;
  const dismiss = useCallback(() => setDismissed(noticeId), [noticeId]);
  const toast = notice && notice.id !== dismissed ? notice : null;

  const onRules = () => setRulesOpen(true);

  return (
    // The shell has px-5: take part of it back, 360 px phones need the width.
    <div className="vt-ctl -mx-3 flex min-h-0 flex-1 touch-manipulation flex-col gap-1.5 text-white">
      <style>{CSS}</style>
      {/* Flat full-screen backdrop above `body::before`. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{ zIndex: -1, background: SKY.night }}
      />
      <Header view={view} me={me} onRules={onRules} />
      {/* A new phase starts with a clean local state. */}
      <PhaseScreen
        key={`${view.phaseSeq}-${view.phase}`}
        view={view}
        me={me}
        players={players}
        colors={colors}
        sender={sender}
        onRules={onRules}
      />
      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      <Toast
        toastKey={noticeId}
        message={toast?.message ?? null}
        onDismiss={dismiss}
        className={
          toast?.tone === "good"
            ? "top-2! bottom-auto! py-3! bg-emerald-700! text-base!"
            : "top-2! bottom-auto! py-3! bg-rose-700! text-base!"
        }
      />
    </div>
  );
}
