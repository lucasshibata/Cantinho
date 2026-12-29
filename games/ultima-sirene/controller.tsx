"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Icon, Toast, cn, type IconName } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { LAST_CALL_MS } from "./constants";
import { ActionsPanel } from "./controller-actions";
import { AttackResult } from "./controller-attack";
import { ItemsRules, ZombiesRules } from "./controller-consult";
import { Final } from "./controller-final";
import { Header } from "./controller-header";
import { useLockedSend, useNews } from "./controller-hooks";
import {
  itemName,
  listNames,
  lockSignature,
  mySurvivor,
  notReady,
  panelFor,
  reconcile,
  statusLine,
  type Sheet,
} from "./controller-logic";
import { OfferSheet, PendingPanel } from "./controller-pending";
import type { PanelProps } from "./controller-props";
import { Setup } from "./controller-setup";
import { Sheets } from "./controller-sheets";
import { Action, useCountdown } from "./controller-ui";
import { isRejected, type Input, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;
type Tab = "act" | "items" | "zombies";

const TABS: readonly { id: Tab; label: string; icon: IconName }[] = [
  { id: "act", label: "Agir", icon: "zap" },
  { id: "items", label: "Itens", icon: "backpack" },
  { id: "zombies", label: "Zumbis", icon: "skull" },
];

/** Warns when the phase of the survivors is about to end. */
function LastCall({ remainingMs, stepSeq }: { remainingMs: number; stepSeq: number }) {
  const left = useCountdown(remainingMs, stepSeq);
  if (left > LAST_CALL_MS) return null;
  return (
    <p
      role="alert"
      className="shrink-0 rounded-xl bg-rose-600 px-2 py-1 text-center text-xl leading-tight"
    >
      <Icon name="warning" /> O tempo está acabando!
    </p>
  );
}

export default function UltimaSireneController({ view, me, players, sendInput, lastEvent }: Props) {
  const [tab, setTab] = useState<Tab>("act");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [notice, setNotice] = useState<{ key: number; message: string } | null>(null);
  const explain = useCallback(
    (message: string) => setNotice((n) => ({ key: (n?.key ?? 0) + 1, message })),
    [],
  );
  const dismiss = useCallback(() => setNotice((n) => n && { key: n.key, message: "" }), []);

  const eventKey = lastEvent?.key;
  const { send, locked } = useLockedSend(
    `${lockSignature(view, me.id)}|${eventKey ?? ""}`,
    sendInput,
  );
  const news = useNews(view, me.id);

  const rejected =
    lastEvent && isRejected(lastEvent.event) && lastEvent.event.playerId === me.id
      ? lastEvent.event.message
      : null;
  useEffect(() => {
    if (rejected) explain(rejected);
  }, [eventKey, rejected, explain]);

  // Other players change the view all the time: the open sheet stays unless its choice is gone.
  useEffect(() => {
    if (!sheet) return;
    const next = reconcile(sheet, view, me.id);
    if (next.sheet !== sheet) setSheet(next.sheet);
    if (next.notice) explain(next.notice);
  }, [sheet, view, me.id, explain]);

  const panel = panelFor(view);
  const [shownPanel, setShownPanel] = useState(panel);
  if (shownPanel !== panel) {
    setShownPanel(panel);
    if (panel === "act") setTab("act");
  }

  const nameOf = (id: string) =>
    id === me.id ? "você" : (players.find((p) => p.id === id)?.name ?? "alguém");
  const props: PanelProps = { view, me, players, nameOf, send, locked, explain };

  const mine = mySurvivor(view, me.id);
  const acting = panel === "act";
  const current: Tab = !acting && tab === "act" ? "zombies" : tab;
  const pending = acting && view.pending !== null;
  const offer = view.phase === "survivors" ? view.offersToMe[0] : undefined;
  const waiting = notReady(view, me.id);

  let content;
  if (panel === "setup") content = <Setup {...props} />;
  else if (panel === "final") content = <Final {...props} />;
  else
    content = (
      <>
        <Header {...props} onItem={(item) => setSheet({ kind: "item", item })} />
        {acting && view.remainingMs !== null && (
          <LastCall remainingMs={view.remainingMs} stepSeq={view.stepSeq} />
        )}
        {!acting && (
          <p
            role="status"
            className="shrink-0 rounded-xl bg-ink-3 px-2 py-1 text-center text-lg leading-tight"
          >
            {statusLine(view, me.id)}
          </p>
        )}
        {view.myOffer && (
          <p
            role="status"
            className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center text-base leading-tight text-pop-yellow"
          >
            Esperando resposta de {nameOf(view.myOffer.toId)} (
            {itemName(mine?.items.find((i) => i.id === view.myOffer?.itemId))})
          </p>
        )}
        {acting && mine?.ready && (
          <p
            role="status"
            className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center text-base leading-tight text-pop-lime"
          >
            {waiting.length
              ? `Você está pronto. Falta: ${listNames(waiting.map(nameOf))}.`
              : "Você está pronto."}
          </p>
        )}
        {!pending && (
          <nav
            className="grid shrink-0 gap-1"
            style={{ gridTemplateColumns: `repeat(${acting ? 3 : 2}, minmax(0, 1fr))` }}
          >
            {TABS.filter((t) => acting || t.id !== "act").map((t) => (
              <button
                key={t.id}
                type="button"
                aria-current={current === t.id ? "page" : undefined}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex min-h-12 min-w-0 touch-manipulation flex-col items-center justify-center rounded-xl text-base leading-none",
                  current === t.id ? "bg-pop-yellow text-ink" : "bg-ink-2 ring-1 ring-white/20",
                )}
              >
                <Icon name={t.icon} />
                {t.label}
              </button>
            ))}
          </nav>
        )}
        <div key={pending ? "pending" : current} className="min-h-0 flex-1 overflow-y-auto">
          {pending ? (
            <PendingPanel {...props} />
          ) : current === "act" ? (
            <ActionsPanel {...props} open={setSheet} />
          ) : current === "items" ? (
            <ItemsRules />
          ) : (
            <ZombiesRules />
          )}
        </div>
        {acting && !pending && mine && (
          <Action
            tone={mine.ready ? "quiet" : "good"}
            locked={locked}
            onClick={() => send({ type: "ready", ready: !mine.ready })}
          >
            <span className="text-2xl">
              <Icon name={mine.ready ? "back" : "check"} />{" "}
              {mine.ready ? "Voltar a agir" : "Pronto"}
            </span>
          </Action>
        )}
      </>
    );

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 text-white">
      {content}
      {sheet && panel !== "setup" && panel !== "final" && (
        <Sheets {...props} sheet={sheet} setSheet={setSheet} />
      )}
      {news.result && !sheet && panel !== "final" && (
        <AttackResult entry={news.result} nameOf={nameOf} onClose={news.dismiss} />
      )}
      {offer && <OfferSheet key={offer.id} {...props} offer={offer} />}
      <Toast toastKey={notice?.key ?? 0} message={notice?.message || null} onDismiss={dismiss} />
    </div>
  );
}
