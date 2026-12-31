"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast } from "@party-games/ui";
import { useCallback, useEffect, useState } from "react";
import { usePreloadArt } from "./art";
import { ActionsPanel } from "./controller-actions";
import { Final } from "./controller-final";
import { Hand } from "./controller-hand";
import { PerkSheet, TakeoverSheet, WatchPanel } from "./controller-help";
import { Header } from "./controller-header";
import { useLockedSend, useNews } from "./controller-hooks";
import {
  itemName,
  lockSignature,
  mySurvivor,
  panelFor,
  reconcile,
  statusLine,
  type Sheet,
} from "./controller-logic";
import { MovePad } from "./controller-move";
import { News } from "./controller-news";
import { layoutOf } from "./map";
import { OfferSheet, PendingPanel } from "./controller-pending";
import type { PanelProps } from "./controller-props";
import { Setup } from "./controller-setup";
import { Sheets } from "./controller-sheets";
import { EndTurn, Order } from "./controller-turn";
import { Action } from "./controller-ui";
import { isRejected, type Input, type PlayerView } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

export default function UltimaSireneController({
  view,
  me: owner,
  players,
  sendInput,
  lastEvent,
}: Props) {
  usePreloadArt("phone");
  // In the turn of a disconnected player this phone plays for, everything here is about them.
  const me = view.actingAs === owner.id ? owner : { ...owner, id: view.actingAs };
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
    lastEvent && isRejected(lastEvent.event) && lastEvent.event.playerId === owner.id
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
  const nameOf = (id: string) =>
    id === owner.id ? "você" : (players.find((p) => p.id === id)?.name ?? "alguém");
  const props: PanelProps = { view, me, players, nameOf, send, locked, explain };

  const mine = mySurvivor(view, me.id);
  const inMatch = panel === "act" || panel === "watch";
  const offer = view.phase === "survivors" ? view.offersToMe[0] : undefined;
  const takeover = view.takeovers[0];
  const openItem = (item: number) => setSheet({ kind: "item", item });
  const myOffer = view.myOffer;

  let content;
  if (panel === "setup") content = <Setup {...props} />;
  else if (panel === "order") content = <Order {...props} />;
  else if (panel === "final") content = <Final {...props} />;
  else
    content = (
      <>
        <Header
          {...props}
          onAbility={() => setSheet({ kind: "ability" })}
          onLevels={() => setSheet({ kind: "levels" })}
          end={
            panel === "act" &&
            mine &&
            !view.pending && (
              <EndTurn
                key={`${view.stepSeq}-${mine.energy}`}
                energy={mine.energy}
                send={send}
                locked={locked}
              />
            )
          }
        />
        {me !== owner && (
          <p className="shrink-0 rounded-xl bg-amber-700 px-2 py-0.5 text-center text-lg leading-tight">
            Você está jogando por {nameOf(me.id)}
          </p>
        )}
        {myOffer && (
          <div className="flex shrink-0 items-center gap-2 rounded-xl bg-ink/85 pl-2">
            <p role="status" className="min-w-0 flex-1 text-base leading-tight text-pop-yellow">
              Esperando resposta de {nameOf(myOffer.toId)} (
              {itemName(mine?.items.find((i) => i.id === myOffer.itemId))})
            </p>
            <div className="shrink-0">
              <Action
                compact
                locked={locked}
                onClick={() => send({ type: "answer", offer: myOffer.id, accept: false })}
              >
                Desistir da oferta
              </Action>
            </div>
          </div>
        )}
        {view.pending && <PendingPanel {...props} onItem={openItem} />}
        {view.pending?.type !== "overflow" &&
          (panel === "act" && view.actions && mine ? (
            // Lying down: arrows on the left; actions over the hand on the right.
            <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto landscape:grid landscape:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] landscape:grid-rows-[minmax(0,1fr)] landscape:overflow-hidden">
              <div className="shrink-0 landscape:flex landscape:min-h-0 landscape:flex-col">
                <MovePad
                  actions={view.actions}
                  place={mine.place}
                  unexplored={view.unexplored}
                  send={send}
                  locked={locked}
                  explain={explain}
                />
              </div>
              <div className="flex shrink-0 flex-col gap-1.5 landscape:min-h-0 landscape:shrink">
                <div className="shrink-0 landscape:min-h-0 landscape:flex-1 landscape:overflow-y-auto">
                  <ActionsPanel {...props} open={setSheet} />
                </div>
                <Hand items={mine.items} onOpen={openItem} />
              </div>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              <p
                role="status"
                className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto rounded-2xl bg-ink-3 px-3 py-2 text-center text-2xl leading-tight"
              >
                {statusLine(view, me.id, nameOf)}
              </p>
              {view.watch && <WatchPanel {...props} onNoise={() => setSheet({ kind: "watch" })} />}
              {mine && mine.status !== "dead" && <Hand items={mine.items} onOpen={openItem} />}
            </div>
          ))}
      </>
    );

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-1.5 text-white">
      {content}
      {sheet && inMatch && <Sheets {...props} sheet={sheet} setSheet={setSheet} />}
      {news.current && !sheet && !offer && inMatch && (
        <News
          key={news.current.seq}
          entry={news.current}
          nameOf={nameOf}
          layout={layoutOf(view)}
          onClose={news.dismiss}
        />
      )}
      {offer && <OfferSheet key={offer.id} {...props} offer={offer} />}
      {takeover && !offer && !view.perkFor && inMatch && <TakeoverSheet {...props} target={takeover} />}
      {view.perkFor && inMatch && <PerkSheet {...props} me={owner} target={view.perkFor} />}
      <Toast toastKey={notice?.key ?? 0} message={notice?.message || null} onDismiss={dismiss} />
    </div>
  );
}
