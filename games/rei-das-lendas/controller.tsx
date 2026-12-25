"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, Toast, cn, useEventSound } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardView } from "./card-view";
import { previewLines } from "./controller-format";
import {
  CardDetail,
  FinalPanel,
  OthersSheet,
  StatusPanel,
  TablePanel,
  YieldPrompt,
  nameOf,
} from "./controller-parts";
import { PickPanel } from "./controller-pick";
import { DiceCup } from "./dice-cup";
import { DieView } from "./die-view";
import { Backdrop, LookStyles } from "./look";
import { RulesSheet } from "./rules-sheet";
import { Token } from "./token";
import type { Input, PlayerView } from "./types";
import { isGameEvent } from "./types";

type Props = ControllerViewProps<PlayerView, Input>;

/*
 * Die size: in landscape the six dice share one row of the center column (about 6.4% of the
 * width each), so the cup and the buttons fit below without scrolling; portrait by the width.
 */
const CSS = `
.rdp-ctl { --die: clamp(40px, min(calc((100dvh - 9rem) / 2.4), calc(100vw * 0.064)), 88px); padding-left: env(safe-area-inset-left); padding-right: env(safe-area-inset-right); }
@media (orientation: portrait) { .rdp-ctl { --die: clamp(44px, calc((100vw - 3rem) / 6.8), 76px); } }
`;

const ROLL_ANIMATION_MS = 500;
/** A sent roll blocks another one for the same roll count until the view moves on, or this long. */
const ROLL_LOCK_MS = 3_000;

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

interface Detail {
  cardId: string;
  slot: number | null;
}

export default function ReiDasLendasController({ view, me, players, sendInput, lastEvent }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [othersOpen, setOthersOpen] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [rollingIdx, setRollingIdx] = useState<number[]>([]);
  const [seenRoll, setSeenRoll] = useState<number | null>(null);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);

  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;

  // Animate the dice that changed (render-time sync, cleared by the timer below).
  if (lastEvent && event?.type === "rolled" && seenRoll !== lastEvent.key) {
    setSeenRoll(lastEvent.key);
    setRollingIdx(event.rolledIndexes);
  }
  useEffect(() => {
    if (rollingIdx.length === 0) return;
    const timer = setTimeout(() => setRollingIdx([]), ROLL_ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [rollingIdx]);

  useEventSound(lastEvent, (raw) => {
    if (!isGameEvent(raw)) return null;
    switch (raw.type) {
      case "picked":
        return raw.playerId === me.id ? "point" : null;
      case "rolled":
        return raw.playerId === me.id ? "dice" : null;
      case "yield_asked":
        return raw.playerIds.includes(me.id) ? "turn" : null;
      case "bought":
        return raw.playerId === me.id ? "coin" : null;
      case "eliminated":
        return raw.playerId === me.id ? "death" : null;
      case "turn_start":
        return raw.playerId === me.id ? "turn" : null;
      default:
        return null;
    }
  });

  const eventKey = lastEvent?.key ?? null;
  useEffect(() => {
    if (!event) return;
    if (event.type === "pick_open" && view.canPick) vibrate([80, 60, 160]);
    if (event.type === "turn_start" && event.playerId === me.id) vibrate([120, 60, 120]);
    if (event.type === "yield_asked" && event.playerIds.includes(me.id))
      vibrate([200, 80, 200, 80, 200]);
    // Only a new event (key) should vibrate again.
  }, [eventKey]);

  const rejected =
    event && event.type === "rejected" && event.playerId === me.id && lastEvent
      ? { key: lastEvent.key, message: event.message }
      : null;
  const toast = rejected && rejected.key !== dismissedKey ? rejected : null;
  const dismissToast = useCallback(() => setDismissedKey(rejected?.key ?? null), [rejected?.key]);

  const names = (id: string) => nameOf(players, id);
  const seat = view.me;
  const rolling = view.phase === "rolling";
  const buying = view.phase === "buying";
  const rollsLeft = Math.max(0, view.rollsMax - view.rollsUsed);
  const marked = view.dice.filter((d) => d.reroll).length;
  const downed = !view.spectator && seat !== null && !seat.alive;

  // A double tap (or cup + button) must not spend two rolls: one "roll" per roll count. The lock
  // is released when the view moves on, on a refusal, or after a while (a lost message).
  const sentRoll = useRef<string | null>(null);
  const rollKey = `${view.turnNo}:${view.rollsUsed}`;
  const roll = () => {
    if (!view.canRoll || sentRoll.current === rollKey) return;
    sentRoll.current = rollKey;
    sendInput({ type: "roll" });
    setTimeout(() => {
      if (sentRoll.current === rollKey) sentRoll.current = null;
    }, ROLL_LOCK_MS);
  };
  const seenRejection = useRef<number | null>(null);
  if (rejected && seenRejection.current !== rejected.key) {
    seenRejection.current = rejected.key;
    sentRoll.current = null;
  }

  const tray = (readOnly: boolean) => (
    <div
      className="flex flex-wrap items-center justify-center gap-[max(0.25rem,min(0.5rem,1vw))]"
      aria-label={readOnly ? "Dados do jogador da vez" : "Seus dados"}
    >
      {view.dice.map((die, i) => (
        <DieView
          key={i}
          face={die.face}
          marked={die.reroll}
          rolling={rollingIdx.includes(i)}
          size={readOnly ? "calc(var(--die) * 0.6)" : undefined}
          disabled={readOnly || !view.canMark || die.face === null}
          onClick={
            !readOnly && view.canMark && die.face !== null
              ? () => sendInput({ type: "mark", index: i, reroll: !die.reroll })
              : undefined
          }
        />
      ))}
    </div>
  );

  const waitingYield =
    view.phase === "yield" && !view.mustYield ? (
      <p
        className="rounded-xl bg-ink-2/85 px-3 py-2 text-center text-sm font-black ring-1 ring-white/20"
        role="status"
      >
        <Icon name="hourglass" />{" "}
        {view.pendingYield && view.pendingYield.askedIds.includes(me.id)
          ? "Aguardando os outros..."
          : "Lendas estão decidindo se fogem..."}
      </p>
    ) : null;

  /* ------------------------------ center column ------------------------------ */
  let center;
  if (view.phase === "final") {
    center = <FinalPanel view={view} meId={me.id} players={players} />;
  } else if (view.myTurn && rolling) {
    center = (
      <div className="flex flex-col items-center gap-3 landscape:gap-2">
        <p className="text-sm font-black uppercase tracking-wide text-amber-300">
          Sua vez · Rolagens restantes: {rollsLeft}
        </p>
        {view.canMark && (
          <p
            className="flex items-center gap-2 rounded-xl bg-sky-900 px-3 py-1.5 text-center text-sm font-black text-white ring-2 ring-sky-400"
            role="note"
          >
            <Icon name="reroll" className="shrink-0 text-sky-300" />
            Toque nos dados que quer TROCAR
          </p>
        )}
        {tray(false)}
        <div className="flex items-center justify-center gap-4">
          <DiceCup
            disabled={!view.canRoll}
            onRoll={roll}
            disabledLabel={rollsLeft > 0 && view.rollsUsed > 0 ? "Marque os dados" : "Sem rolagens"}
          />
          <BigButton
            block={false}
            disabled={!view.canRoll}
            onClick={roll}
            className="min-h-14 px-6 py-3 [@media(max-height:340px)]:px-3 [@media(max-height:340px)]:py-1"
          >
            <Icon name="dice" />{" "}
            {view.rollsUsed === 0
              ? "Rolar"
              : marked > 0
                ? `Trocar ${marked} ${marked === 1 ? "dado" : "dados"}`
                : "Marque os dados"}
          </BigButton>
        </div>
      </div>
    );
  } else if (view.myTurn && buying) {
    const options = new Map(view.buy.map((o) => [o.slot, o]));
    center = (
      <div className="flex flex-col gap-2">
        <h2 className="text-center text-sm font-black uppercase tracking-wide text-amber-300">
          Sua vez · Toque numa carta
        </h2>
        <p className="text-center text-xs font-bold text-white/85 landscape:hidden">
          Deslize para o lado para ver todas
        </p>
        {/* Horizontal row of fixed-width cards (a 3-column grid squeezed the cards together). */}
        <div className="flex touch-manipulation snap-x snap-mandatory items-stretch gap-2 overflow-x-auto overscroll-x-contain px-1 pb-2">
          {view.market.map((slot, i) => {
            if (!slot) {
              return (
                <div
                  key={i}
                  className="flex aspect-[360/487] w-40 shrink-0 snap-start items-center justify-center rounded-xl bg-ink-2/85 text-sm font-bold text-white/85 ring-1 ring-white/20"
                >
                  vazio
                </div>
              );
            }
            const opt = options.get(slot.slot);
            return (
              <div key={i} className="flex w-40 shrink-0 snap-start">
                <CardView
                  cardId={slot.cardId}
                  cost={opt?.cost ?? slot.cost}
                  affordable={opt?.affordable ?? false}
                  onClick={() => setDetail({ cardId: slot.cardId, slot: slot.slot })}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  } else if (view.spectator || downed) {
    center = (
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-xl font-black">
          {downed ? "Você foi derrotado, assista ao resto" : "Você está assistindo esta partida"}
        </p>
        <p className="text-sm font-bold text-white/85">Vez de {names(view.turnId)}</p>
        {tray(true)}
      </div>
    );
  } else {
    center = (
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-xl font-black">
          {view.myTurn ? "Sua vez" : `Vez de ${names(view.turnId)}`}
        </p>
        {waitingYield}
        {view.dice.some((d) => d.face !== null) && tray(true)}
      </div>
    );
  }

  /* ------------------------------ right column ------------------------------ */
  let right;
  if (view.phase === "final") {
    right = null;
  } else if (view.myTurn && rolling) {
    right = (
      <div className="flex flex-col gap-2">
        {view.preview ? (
          <div className="rdl-plate relative p-4 [--frame:1.5rem]" aria-live="polite">
            <h2 className="text-xs font-black uppercase tracking-widest text-white/85">
              Se parar agora
            </h2>
            <ul className="mt-1 flex flex-col gap-0.5 text-base font-black">
              {previewLines(
                view.preview,
                names,
                view.spots.olimpo === null ? "Olimpo" : "Santuário",
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="rdl-plate relative p-4 text-sm font-bold [--frame:1.5rem]">
            Role os dados para ver o que acontece.
          </p>
        )}
        <BigButton
          variant="secondary"
          disabled={!view.canResolve}
          onClick={() => sendInput({ type: "resolve" })}
        >
          <Icon name="check" /> Resolver
        </BigButton>
      </div>
    );
  } else if (view.myTurn && buying) {
    right = (
      <div className="flex flex-col gap-2">
        <p className="text-center text-sm font-black">
          <Token kind="energy" /> Energia: {seat?.energy ?? 0}
        </p>
        <BigButton
          variant="secondary"
          disabled={!view.canSweep}
          onClick={() => sendInput({ type: "sweep" })}
        >
          Trocar vitrine ({view.sweepCost})
        </BigButton>
        <BigButton disabled={!view.canEndTurn} onClick={() => sendInput({ type: "end_turn" })}>
          Terminar vez
        </BigButton>
      </div>
    );
  } else {
    right = <TablePanel view={view} players={players} />;
  }

  if (view.phase === "picking" && view.pick) {
    return (
      <>
        <LookStyles />
        <Backdrop tint={view.canPick ? "bg-emerald-900/80" : "bg-ink-2/65"} />
        <PickPanel
          view={view}
          pick={view.pick}
          players={players}
          refusal={rejected?.key ?? null}
          onPick={(monster) => sendInput({ type: "pick", monster })}
        />
        <Toast
          toastKey={toast?.key ?? 0}
          message={toast?.message ?? null}
          onDismiss={dismissToast}
        />
      </>
    );
  }

  return (
    <div
      className={cn(
        // The room shell gives a fixed-height box: scroll inside it instead of cutting content.
        "rdp-ctl touch-manipulation flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1 text-white landscape:grid landscape:grid-cols-[21%_minmax(0,1fr)_25%] landscape:overflow-hidden",
        // Bounded row: without it the row grows with its content and the columns never scroll.
        view.autopilotNotice
          ? "landscape:grid-rows-[auto_minmax(0,1fr)]"
          : "landscape:grid-rows-[minmax(0,1fr)]",
      )}
    >
      <style>{CSS}</style>
      <LookStyles />
      {/* The game covers the whole screen (no forest photo behind), green on my turn. */}
      <Backdrop
        tint={view.myTurn && view.phase !== "final" ? "bg-emerald-900/80" : "bg-ink-2/65"}
      />
      {view.autopilotNotice && (
        <p
          className="rounded-xl bg-sky-700 px-3 py-2 text-center text-sm font-black landscape:col-span-3"
          role="status"
        >
          <Icon name="robot" /> O piloto automático jogou por você enquanto você estava fora.
        </p>
      )}
      <StatusPanel
        view={view}
        me={me}
        players={players}
        onCard={(cardId) => setDetail({ cardId, slot: null })}
        onRules={() => setRulesOpen(true)}
        onOthers={() => setOthersOpen(true)}
      />
      <section
        className="flex min-h-0 flex-col gap-3 portrait:shrink-0 landscape:overflow-y-auto"
        aria-label="Mesa"
      >
        {/* my-auto centers without cutting the top when the column overflows (justify-center did). */}
        <div className="my-auto flex min-w-0 flex-col gap-3">{center}</div>
      </section>
      {right && (
        <aside className="flex min-h-0 flex-col gap-2 portrait:shrink-0 landscape:overflow-y-auto">
          {right}
        </aside>
      )}

      {view.mustYield && (
        <YieldPrompt
          view={view}
          players={players}
          onAnswer={(leave) => sendInput({ type: "yield", leave })}
        />
      )}
      {rulesOpen && <RulesSheet onClose={() => setRulesOpen(false)} />}
      {othersOpen && (
        <OthersSheet
          view={view}
          meId={me.id}
          players={players}
          onClose={() => setOthersOpen(false)}
        />
      )}
      {detail && (
        <CardDetail
          cardId={detail.cardId}
          cost={
            detail.slot !== null ? view.buy.find((o) => o.slot === detail.slot)?.cost : undefined
          }
          affordable={
            detail.slot !== null
              ? view.buy.find((o) => o.slot === detail.slot)?.affordable
              : undefined
          }
          onBuy={
            detail.slot !== null && view.myTurn && buying
              ? () => {
                  sendInput({ type: "buy", slot: detail.slot ?? 0 });
                  setDetail(null);
                }
              : undefined
          }
          onClose={() => setDetail(null)}
        />
      )}
      <Toast toastKey={toast?.key ?? 0} message={toast?.message ?? null} onDismiss={dismissToast} />
    </div>
  );
}
