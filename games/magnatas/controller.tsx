"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { ART, headerFrame, ICON, tabFrame } from "./art";
import { Final } from "./controller-final";
import { GamePanel } from "./controller-game";
import {
  EMPTY_GOODS,
  focusKey,
  isAnimating,
  isDeciding,
  mainAction,
  perspective,
  shownView,
  spaceLabel,
  viewSignature,
  type Draft,
} from "./controller-logic";
import { PickPanel } from "./controller-pick";
import { PlayersPanel } from "./controller-players";
import type { ConfirmRequest, PanelProps } from "./controller-props";
import { PropertyList } from "./controller-properties";
import { Setup } from "./controller-setup";
import { TradeComposer } from "./controller-trade";
import { Clock, Confirm, DeedDialog } from "./controller-ui";
import { Art, Scenery, Token } from "./look";
import { money } from "./text";
import { isRejected, type Input, type PlayerView } from "./types";
import { usePreloadArt } from "./use-art";

type Props = ControllerViewProps<PlayerView, Input>;

/** Buttons unlock by themselves after this, so a lost message never traps the player. */
const UNLOCK_MS = 1_500;

const TABS = [
  { id: "game", label: "Jogo", icon: ICON.board },
  { id: "properties", label: "Minhas propriedades", icon: ICON.properties },
  { id: "players", label: "Jogadores", icon: ICON.players },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Ignores taps between sending something and the view changing. */
function useLockedSend(signature: string, sendInput: (input: Input) => void) {
  const [lock, setLock] = useState<string | null>(null);
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (lock === null) return;
    const id = setTimeout(() => {
      sent.current = null;
      setLock(null);
    }, UNLOCK_MS);
    return () => clearTimeout(id);
  }, [lock]);
  const send = useCallback(
    (input: Input) => {
      if (sent.current === signature) return;
      sent.current = signature;
      setLock(signature);
      sendInput(input);
    },
    [signature, sendInput],
  );
  return { send, locked: lock === signature };
}

function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

export default function MagnatasController({ view: live, me, players, sendInput, lastEvent }: Props) {
  // The dice and the cards show first on the TV: hold the last view from before the animation.
  const [settled, setSettled] = useState(live);
  if (!isAnimating(live) && settled !== live) setSettled(live);
  const view = shownView(live, settled);

  const [tab, setTab] = useState<Tab>("game");
  const [draft, setDraft] = useState<(Draft & { counterId: number | null }) | null>(null);
  const [deed, setDeed] = useState<number | null>(null);
  const [asking, setAsking] = useState<(ConfirmRequest & { stepSeq: number }) | null>(null);
  const [notice, setNotice] = useState<{ key: number; message: string } | null>(null);

  const explain = useCallback((message: string) => setNotice((n) => ({ key: (n?.key ?? 0) + 1, message })), []);
  const dismiss = useCallback(() => setNotice((n) => n && { key: n.key, message: "" }), []);

  usePreloadArt();

  const eventKey = lastEvent?.key;
  const { send, locked } = useLockedSend(`${viewSignature(live)}|${eventKey ?? ""}`, sendInput);

  const rejected = lastEvent && isRejected(lastEvent.event) && lastEvent.event.playerId === me.id ? lastEvent.event.message : null;
  useEffect(() => {
    if (rejected) explain(rejected);
  }, [eventKey, rejected, explain]);

  const action = mainAction(live, me.id);
  const deciding = isDeciding(action);
  const wasDeciding = useRef(false);
  useEffect(() => {
    if (deciding && !wasDeciding.current) vibrate([120, 60, 120]);
    wasDeciding.current = deciding;
  }, [deciding]);

  const focus = focusKey(live, me.id);
  useEffect(() => {
    if (focus === null) return;
    setTab("game");
    setDraft(null);
    setDeed(null);
  }, [focus]);

  const nameOf = (id: string) => (id === me.id ? "Você" : (players.find((p) => p.id === id)?.name ?? "Jogador"));
  const panel: PanelProps = {
    view,
    me,
    players,
    nameOf,
    send,
    locked,
    explain,
    confirm: (request) => setAsking({ ...request, stepSeq: live.stepSeq }),
  };

  const mine = view.seats.find((s) => s.playerId === me.id);
  const myTurn = !view.spectator && view.turnId === me.id;
  // The composer only lives while its offer can still be sent.
  const composing =
    draft !== null &&
    !view.spectator &&
    (draft.counterId === null
      ? live.proposeBlocked === null
      : live.phase === "trade" && live.myTrade?.id === draft.counterId && live.myTrade.responderId === me.id);

  const openCounter = () => {
    const trade = live.myTrade;
    if (!trade) return;
    const { iGive, iGet, otherId } = perspective(trade, me.id);
    setDraft({ toId: otherId, give: iGive, want: iGet, counterId: trade.id });
  };

  let content;
  if (view.phase === "setup") content = <Setup {...panel} />;
  else if (view.phase === "pick") content = <PickPanel {...panel} />;
  else if (view.phase === "final") content = <Final {...panel} />;
  else if (composing)
    content = (
      <TradeComposer
        {...panel}
        draft={draft}
        counterId={draft.counterId}
        onDraft={(next) => setDraft({ ...next, counterId: draft.counterId })}
        onClose={() => setDraft(null)}
      />
    );
  else
    content = (
      <>
        <div key={tab} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
          {tab === "game" ? (
            <GamePanel
              {...panel}
              openProperties={() => setTab("properties")}
              openTrade={() => setDraft({ toId: "", give: EMPTY_GOODS, want: EMPTY_GOODS, counterId: null })}
              openCounter={openCounter}
              openDeed={setDeed}
            />
          ) : tab === "properties" ? (
            <PropertyList {...panel} onOpen={setDeed} />
          ) : (
            <PlayersPanel {...panel} onOpen={setDeed} />
          )}
        </div>
        <nav className="grid shrink-0 grid-cols-3 gap-1">
          {TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={cn(
                "flex min-h-16 touch-manipulation flex-col items-center justify-center gap-0.5 text-sm leading-[0.8] min-[380px]:text-base min-[380px]:leading-[0.8]",
                tab === id ? "text-ink" : "[text-shadow:0_1px_0_#0b0618]",
              )}
              style={tabFrame(tab === id)}
            >
              <Art src={icon} className="size-7" />
              {label}
            </button>
          ))}
        </nav>
      </>
    );

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 text-white">
      <Scenery veil={0.35} src={ART.phoneScenery} />
      {view.phase !== "setup" && view.phase !== "pick" && view.phase !== "final" && (
        <header className="shrink-0 px-2 py-0.5" style={headerFrame()}>
          <div className="flex items-center justify-between gap-2">
            {mine && !view.spectator && mine.token !== null && <Token token={mine.token} color={me.color} className="h-12" />}
            <div className="min-w-0 flex-1">
              {mine && !view.spectator ? (
                <>
                  <p className="text-3xl leading-none text-pop-yellow tabular-nums">
                    {money(mine.cash)}
                  </p>
                  <p className="truncate text-base leading-tight text-white/80">{spaceLabel(mine, view.layout)}</p>
                </>
              ) : (
                <p className="text-xl leading-tight">
                  {mine?.out === "bankrupt" ? "Você faliu" : mine?.out === "quit" ? "Você desistiu" : "Assistindo"}
                </p>
              )}
            </div>
            <p
              role="status"
              className={cn(
                "min-w-0 max-w-[55%] truncate rounded-xl px-2 py-1 text-xl leading-tight",
                myTurn ? "bg-pop-yellow text-ink" : "bg-ink",
              )}
            >
              {view.turnId === null ? "Sorteio" : myTurn ? "Sua vez!" : `Vez de ${nameOf(view.turnId)}`}
            </p>
          </div>
          <Clock remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} />
        </header>
      )}
      {view.spectator && view.phase !== "final" && (
        <p className="shrink-0 rounded-2xl bg-rose-700 px-3 py-1 text-center text-base leading-tight">
          Você está fora do jogo: acompanhe a partida.
        </p>
      )}
      {view.lastRound && view.phase !== "final" && (
        <p className="shrink-0 text-center text-base leading-tight text-pop-yellow">Última rodada!</p>
      )}
      {content}
      {deed !== null && (
        <DeedDialog id={deed} info={view.properties.find((p) => p.id === deed)} nameOf={nameOf} onClose={() => setDeed(null)} />
      )}
      {asking && asking.stepSeq === live.stepSeq && (
        <Confirm request={asking} locked={locked} onClose={() => setAsking(null)} />
      )}
      <Toast toastKey={notice?.key ?? 0} message={notice?.message || null} onDismiss={dismiss} />
    </div>
  );
}
