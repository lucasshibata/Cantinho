"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { TargetPicker, TurnActions } from "./controller-actions";
import { ExchangeChoice, LoseChoice } from "./controller-choose";
import { Final } from "./controller-final";
import { Header } from "./controller-header";
import { useLockedSend, vibrate } from "./controller-hooks";
import { attentionKey, namer } from "./controller-logic";
import { LeaderMenu, PauseCover } from "./controller-pause";
import { ReactPanel, Watching } from "./controller-react";
import { Setup } from "./controller-setup";
import { History, MyRow, Opponents } from "./controller-table";
import { HARBOR } from "./look";
import { RulesSheet } from "./rules-sheet";
import { isGameEvent, type ActionKind, type ActionOption, type Input, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;
type SendProps = { send: (input: Input) => void; locked: boolean };

/** The part under the top strip while a match is running. */
function Table({ view, me, players, send, locked }: Pick<Props, "view" | "me" | "players"> & SendProps) {
  // A choice of target only lives in the turn it was opened in.
  const turnKey = `${view.match}:${view.turnSeq}`;
  const [aiming, setAiming] = useState<{ key: string; kind: ActionKind } | null>(null);
  const aimed = aiming?.key === turnKey ? view.actions.find((a) => a.kind === aiming.kind && a.targetIds) : undefined;
  const seat = view.seats.find((s) => s.playerId === me.id);

  if (view.spectator || !seat || seat.eliminated || seat.gone) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p className="shrink-0 rounded-2xl bg-[#123a55] px-3 py-3 text-center text-2xl leading-tight">
          Você está fora. Acompanhe pela TV.
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <History log={view.log} nameOf={namer(view.seats, me.id)} />
        </div>
      </div>
    );
  }
  if (view.mustLose) {
    return <LoseChoice key={`${turnKey}:${view.hand.length}`} view={view} locked={locked} send={send} />;
  }
  if (view.exchange) {
    return <ExchangeChoice key={`${turnKey}:${view.exchange.cards.map((c) => c.id).join()}`} view={view} locked={locked} send={send} />;
  }

  const pick = (option: ActionOption) => {
    if (option.targetIds) setAiming({ key: turnKey, kind: option.kind });
    else send({ type: "act", kind: option.kind });
  };
  return (
    <>
      {aimed ? (
        <TargetPicker
          view={view}
          players={players}
          option={aimed}
          locked={locked}
          onTarget={(targetId) => send({ type: "act", kind: aimed.kind, targetId })}
          onBack={() => setAiming(null)}
        />
      ) : (
        <Opponents view={view} meId={me.id} players={players} />
      )}
      <MyRow view={view} meId={me.id} />
      {view.react ? (
        <ReactPanel key={`${view.match}:${view.react.seq}`} view={view} meId={me.id} locked={locked} send={send} />
      ) : view.actions.length > 0 ? (
        !aimed && <TurnActions key={turnKey} view={view} locked={locked} onPick={pick} />
      ) : (
        <Watching view={view} meId={me.id} />
      )}
    </>
  );
}

export default function PortoSinoController({ view, me, players, sendInput, lastEvent }: Props) {
  const [helpOpen, setHelpOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);
  const { send, locked } = useLockedSend(view, sendInput);

  const attention = attentionKey(view);
  useEffect(() => {
    if (attention) vibrate([150, 80, 150]);
  }, [attention]);

  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejected = event?.type === "rejected" && event.playerId === me.id && lastEvent?.key !== dismissedKey ? event.message : null;
  const toastKey = lastEvent?.key ?? 0;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);
  const openHelp = () => setHelpOpen(true);

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-1.5 text-white">
      {/* Flat backdrop over the forest photo, right above `body::before`. */}
      <div aria-hidden className="pointer-events-none fixed inset-0" style={{ background: HARBOR.night, zIndex: -1 }} />
      {view.phase === "setup" ? (
        <Setup view={view} send={sendInput} onHelp={openHelp} />
      ) : view.phase === "final" ? (
        <Final view={view} meId={me.id} locked={locked} send={send} />
      ) : (
        <>
          <Header view={view} meId={me.id} onHelp={openHelp} onMenu={view.isLeader ? () => setMenuOpen(true) : null} />
          <div className="relative flex min-h-0 flex-1 flex-col gap-1.5">
            <Table view={view} me={me} players={players} send={send} locked={locked} />
            {view.paused && <PauseCover view={view} send={send} />}
          </div>
          {menuOpen && view.isLeader && <LeaderMenu view={view} send={send} onClose={() => setMenuOpen(false)} />}
        </>
      )}
      {helpOpen && <RulesSheet onClose={() => setHelpOpen(false)} />}
      <Toast toastKey={toastKey} message={rejected} onDismiss={dismiss} />
    </div>
  );
}
