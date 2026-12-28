"use client";

import type { ControllerViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, Toast, cn } from "@party-games/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { gemArt, usePreloadArt } from "./art";
import { CardView } from "./card-view";
import { canGroup } from "./deck";
import { MAX_MISSED_TURNS } from "./constants";
import { Actions } from "./controller-actions";
import { Hand } from "./controller-hand";
import { RacePile } from "./controller-race";
import { Result } from "./controller-result";
import { Setup } from "./controller-setup";
import { RulesSheet } from "./rules-sheet";
import { describeEvent } from "./text";
import { COLOR_THEME } from "./theme";
import { TurnClock } from "./turn-clock";
import { isGameEvent, type Input, type PlayerView } from "./types";

/*
 * Phone lying down (required, see `orientation` in the web registry): two rows of cards fit between
 * the shell's bar and the buttons (~11rem in all). Standing up (tablets, windows): 5 per row.
 */
const CSS = `
.lo-ctl { --lo-aside: clamp(11.5rem, 30vw, 17rem); --lo-card: clamp(3.05rem, calc((100dvh - 11.5rem) / 3), 6.5rem); }
@media (orientation: portrait) { .lo-ctl { --lo-card: min(16.5vw, 4.5rem); } }
`;

type Props = ControllerViewProps<PlayerView, Input>;

function vibrate(pattern: number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
}

/**
 * Everybody in seat order, me included: one row standing up (8 fit in 320 px), four per row lying
 * down. Cards left, "Last!",
 * points and whose turn it is. The names are on the TV.
 */
function Seats({ view, players }: { view: PlayerView; players: readonly PublicPlayer[] }) {
  return (
    <ul className="flex shrink-0 gap-1 landscape:grid landscape:grid-cols-4 landscape:gap-y-2 landscape:pt-1" aria-label="Jogadores">
      {view.seats
        .filter((s) => !s.removed)
        .map((seat) => {
          const player = players.find((p) => p.id === seat.playerId);
          return (
            <li
              key={seat.playerId}
              aria-label={`${player?.name ?? "Jogador"}: ${seat.cardCount} cartas${seat.called ? ", avisou Last!" : ""}`}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center rounded-xl pb-0.5 pt-1.5 text-xl font-black leading-tight tabular-nums landscape:flex-row landscape:justify-center landscape:gap-1 landscape:pb-1",
                seat.isTurn ? "bg-pop-yellow text-ink" : "bg-ink-3",
                player && !player.connected && "opacity-50",
              )}
            >
              {player && <InlineAvatar player={player} className="text-lg" />}
              {seat.cardCount}
              {view.options.mode === "points" && <span className="text-sm leading-none">{seat.points}p</span>}
              {seat.called && (
                <span className="absolute -top-1.5 rounded-full bg-rose-600 px-1 text-sm leading-tight text-white">Last!</span>
              )}
            </li>
          );
        })}
    </ul>
  );
}

function Table({ view, log }: { view: PlayerView; log: string | null }) {
  const theme = COLOR_THEME[view.activeColor];
  return (
    <section
      aria-label="Mesa"
      className="flex shrink-0 items-center gap-3 rounded-2xl px-2 py-1.5"
      style={{ background: theme.fill, color: theme.ink }}
    >
      {view.top && <CardView card={view.top} width="2.75rem" chosen={view.activeColor} />}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="flex items-center gap-2 text-xl font-black">
          <span className="min-w-0 truncate">
            <img src={gemArt(view.activeColor)} alt="" className="inline-block size-[1.3em] object-contain align-[-0.3em]" />{" "}
            {/* No room for the name on the smallest phones lying down. */}
            <span className="max-[699px]:landscape:sr-only">{theme.name}</span>
          </span>
          {view.pending && (
            <span className="rounded-full bg-rose-700 px-2 text-white ring-2 ring-white">+{view.pending.count}</span>
          )}
          <span className="ml-auto shrink-0 text-base" aria-label={`Monte: ${view.drawCount} cartas`}>
            <Icon name="layers" /> {view.drawCount}
          </span>
          <Icon
            name="reroll"
            label={view.direction === 1 ? "Sentido horário" : "Sentido anti-horário"}
            className={cn("transition-transform", view.direction === -1 && "-scale-x-100")}
          />
        </p>
        {/* Two lines always, so the hand below never jumps. */}
        <p className="line-clamp-2 min-h-[2.5em] text-base" aria-live="polite">
          {log}
        </p>
      </div>
    </section>
  );
}

function Playing({ view, me, players, sendInput, onHelp }: Omit<Props, "lastEvent"> & { onHelp: () => void }) {
  const [picked, setPicked] = useState<{ seq: number; ids: string[] } | null>(null);
  const nameOf = (id: string) => (id === me.id ? "Você" : (players.find((p) => p.id === id)?.name ?? "Jogador"));
  // The first chosen card has to match the table; the others only have to match the first one.
  const [firstId, ...restIds] = view.myTurn && picked?.seq === view.turnSeq ? picked.ids : [];
  const selected = view.hand.find((c) => c.id === firstId && view.playableIds.includes(c.id)) ?? null;
  const group = selected && view.canMass ? view.hand.filter((c) => canGroup(view.options.mass, selected, c)).map((c) => c.id) : [];
  const extraIds = restIds.filter((id) => group.includes(id));
  const selectedIds = selected ? [selected.id, ...extraIds] : [];
  const canCut = !view.myTurn && view.playableIds.length > 0;
  const tapCard = (id: string) => {
    // Out of turn only a cut is possible, and it is a race: one tap plays it.
    if (canCut) return sendInput({ type: "play", cardId: id });
    const pick = (ids: string[]) => setPicked({ seq: view.turnSeq, ids });
    if (id === selected?.id) pick([]);
    else if (extraIds.includes(id)) pick(selectedIds.filter((x) => x !== id));
    else pick(group.includes(id) ? [...selectedIds, id] : [id]);
  };
  const logText = view.log.map((l) => describeEvent(l.event, nameOf)).filter((t) => t !== null);
  const status = view.race
    ? "Regra do 9!"
    : canCut
      ? "Pode cortar!"
      : view.spectator
    ? `Assistindo: vez de ${nameOf(view.turnId ?? "")}`
    : view.myTurn
      ? view.drawnId
        ? "Comprou! Jogue ou passe"
        : view.pending
          ? "Responda ou compre!"
          : "Sua vez!"
      : `Vez de ${nameOf(view.turnId ?? "")}`;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row landscape:gap-3">
      <aside className="flex shrink-0 flex-col gap-2 landscape:min-h-0 landscape:w-[var(--lo-aside)] landscape:overflow-y-auto">
      <div className={cn("flex shrink-0 items-center gap-2 rounded-2xl py-1 pl-3 pr-1", view.myTurn || canCut ? "bg-pop-yellow text-ink" : "bg-ink-3")}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-black leading-tight" role="status">
            {status}
          </p>
          <TurnClock remainingMs={view.turnRemainingMs} turnSeq={view.turnSeq} onYellow={view.myTurn || canCut} className="text-lg" />
        </div>
        <button type="button" aria-label="Como jogar" onClick={onHelp} className="grid size-11 shrink-0 place-items-center text-2xl">
          <Icon name="question" />
        </button>
      </div>
      <Seats view={view} players={players} />
      <Table view={view} log={logText.slice(-2).join(". ") || null} />
      </aside>
      {(!view.spectator || view.race) && (
        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-2" aria-label="Jogada">
          {view.race ? (
            <RacePile view={view} sendInput={sendInput} />
          ) : (
            <Hand view={view} selectedIds={selectedIds} groupIds={group} onTap={tapCard} />
          )}
          {!view.spectator && <Actions view={view} selected={selected} extraIds={extraIds} sendInput={sendInput} />}
        </section>
      )}
    </div>
  );
}

export default function LastOneController({ view, me, players, sendInput, lastEvent }: Props) {
  usePreloadArt();
  const [rulesOpen, setRulesOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<number | null>(null);

  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (view.myTurn && !wasMyTurn.current) vibrate([120, 60, 120]);
    wasMyTurn.current = view.myTurn;
  }, [view.myTurn]);

  const canTap = view.canTap;
  useEffect(() => {
    if (canTap) vibrate([200]);
  }, [canTap]);

  const event = lastEvent && isGameEvent(lastEvent.event) ? lastEvent.event : null;
  const rejected = event?.type === "rejected" && event.playerId === me.id && lastEvent?.key !== dismissedKey;
  const toastKey = lastEvent?.key ?? 0;
  const dismiss = useCallback(() => setDismissedKey(toastKey), [toastKey]);
  const closeRules = useCallback(() => setRulesOpen(false), []);

  return (
    <div className="lo-ctl flex min-h-0 flex-1 touch-manipulation flex-col gap-2 text-white">
      <style>{CSS}</style>
      {/* Flat backdrop over the forest photo, right above `body::before`. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-ink-2" style={{ zIndex: -1 }} />
      {/* While playing, the turn bar carries the help button: every pixel goes to the hand. The VIP's setup has its own. */}
      {view.phase !== "playing" && !(view.phase === "setup" && view.canConfigure) && (
        <header className="flex shrink-0 items-center justify-between gap-2">
          <p className="truncate text-lg font-black leading-none">Last One</p>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="min-h-9 shrink-0 rounded-full bg-ink-3 px-3 text-base font-black ring-2 ring-white/30"
          >
            <Icon name="question" /> Como jogar
          </button>
        </header>
      )}

      {view.removed && (
        <p className="rounded-2xl bg-rose-700 px-3 py-2 text-center text-lg font-black leading-tight">
          Você saiu desta partida por perder {MAX_MISSED_TURNS} turnos seguidos.
        </p>
      )}
      {view.phase === "setup" && <Setup view={view} sendInput={sendInput} onHelp={() => setRulesOpen(true)} />}
      {view.phase === "playing" && <Playing view={view} me={me} players={players} sendInput={sendInput} onHelp={() => setRulesOpen(true)} />}
      {(view.phase === "round_end" || view.phase === "final") && (
        <Result view={view} meId={me.id} players={players} sendInput={sendInput} />
      )}

      {rulesOpen && <RulesSheet options={view.options} onClose={closeRules} />}
      <Toast toastKey={toastKey} message={rejected && event.type === "rejected" ? event.message : null} onDismiss={dismiss} />
    </div>
  );
}
