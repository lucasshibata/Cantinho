"use client";

import { Icon, cn } from "@party-games/ui";
import { beanArt, frame, teamFrame } from "./art";
import { CardView, SuitIcon, cardName } from "./card-view";
import { CARDS_PER_HAND, DECK_LABEL, FIXED_MANILHAS, TARGET, VARIANT_RULES } from "./constants";
import { teamLabel } from "./controller-logic";
import { useCountdown } from "./controller-hooks";
import { Picture } from "./look";
import type { PlayerView, Rank, Suit, Team } from "./types";

const TEAM_BG: Record<Team, string> = { 0: "bg-sky-700", 1: "bg-orange-700" };

/** Fixed manilhas of the Mineiro, the zap first. */
function FixedManilhas() {
  return (
    <span className="flex gap-1" aria-label="Manilhas, da maior para a menor: 4 de paus, 7 de copas, ás de espadas, 7 de ouros">
      {[...FIXED_MANILHAS].reverse().map((id) => {
        const [rank, suit] = id.split("-") as [Rank, Suit];
        return (
          <span key={id} aria-hidden className="flex items-center gap-0.5 rounded-md bg-[#fff4d8] px-1 text-lg leading-tight text-ink">
            {rank}
            <SuitIcon suit={suit} className="size-3" />
          </span>
        );
      })}
    </span>
  );
}

/** Always on top: variant, score, what the hand is worth and the manilhas. */
export function Header({ view, onHelp, onTaunt }: { view: PlayerView; onHelp: () => void; onTaunt?: () => void }) {
  const mine: Team = view.myTeam ?? 0;
  const theirs: Team = mine === 0 ? 1 : 0;
  const score = (team: Team) => (
    <span className="flex min-w-0 flex-1 items-center gap-1 px-2.5 py-0.5" style={teamFrame(team, "9px")}>
      <Picture src={beanArt(team)} className="h-4 brightness-150" />
      <span className="min-w-0 flex-1 truncate text-lg leading-none">{teamLabel(team, view.myTeam)}</span>
      <span className="text-3xl leading-none tabular-nums">{view.points[team]}</span>
    </span>
  );
  const icon = "grid size-9 shrink-0 touch-manipulation place-items-center text-xl";
  return (
    <header className="flex shrink-0 flex-col gap-1">
      <div className="flex items-center gap-1">
        <p className="min-w-0 flex-1 truncate text-xl leading-none text-pop-yellow">
          {VARIANT_RULES[view.options.variant].label.replace("Truco ", "")} · {DECK_LABEL[view.options.deck].toLowerCase()}
        </p>
        {onTaunt && (
          <button type="button" aria-label="Provocar" onClick={onTaunt} className={icon} style={frame("dark", "10px")}>
            <Icon name="chat" />
          </button>
        )}
        <button type="button" aria-label="Como jogar" onClick={onHelp} className={icon} style={frame("dark", "10px")}>
          <Icon name="question" />
        </button>
      </div>
      <div className="flex items-stretch gap-1" aria-label={`Placar, partida até ${TARGET}`}>
        {score(mine)}
        {score(theirs)}
      </div>
      <div className="flex min-h-10 items-center justify-between gap-2 px-3" style={frame("dark", "12px")}>
        <p className="shrink-0 text-2xl leading-none">
          Vale <span className="text-pop-yellow">{view.value}</span>
        </p>
        {view.options.variant === "mineiro" ? (
          <FixedManilhas />
        ) : (
          view.vira &&
          view.manilhaRank && (
            <span className="flex items-center gap-2 text-lg leading-none">
              Vira
              <CardView card={view.vira} width="1.7rem" />
              <span>
                manilha <span className="text-2xl text-pop-yellow">{view.manilhaRank}</span>
              </span>
            </span>
          )
        )}
      </div>
    </header>
  );
}

/** Tricks won so far and the cards of the current one. */
export function Table({ view }: { view: PlayerView }) {
  const trick = view.tricks[view.tricks.length - 1];
  const nameOf = (id: string) => view.seats.find((s) => s.playerId === id)?.name ?? "Jogador";
  return (
    <section aria-label="Mesa" className="flex shrink-0 flex-col gap-1 px-3 py-2" style={frame("board", "12px")}>
      <ol className="flex gap-1" aria-label="Vazas">
        {Array.from({ length: CARDS_PER_HAND }, (_, i) => {
          const t = view.tricks[i];
          const text = !t?.done ? `${i + 1}ª vaza` : t.winnerTeam === null ? "Empate" : teamLabel(t.winnerTeam, view.myTeam);
          return (
            <li
              key={i}
              className={cn(
                "flex-1 rounded-full px-1 text-center text-base leading-tight",
                t?.done ? (t.winnerTeam === null ? "bg-slate-600" : TEAM_BG[t.winnerTeam]) : "bg-black/30",
              )}
            >
              {text}
            </li>
          );
        })}
      </ol>
      <ul className="flex min-h-[4.3rem] items-start justify-center gap-1">
        {trick?.cards.length ? (
          trick.cards.map((c) => (
            <li
              key={c.playerId}
              className="flex min-w-0 max-w-16 flex-1 flex-col items-center"
              aria-label={`${nameOf(c.playerId)}: ${c.card ? cardName(c.card) : "carta encoberta"}`}
            >
              <CardView
                card={c.card}
                width="2.25rem"
                className={cn("rounded", trick.winnerId === c.playerId && "ring-4 ring-pop-yellow")}
              />
              <span className="w-full truncate text-center text-base leading-tight">{nameOf(c.playerId)}</span>
            </li>
          ))
        ) : (
          <li className="self-center text-lg text-white/80">Mesa limpa</li>
        )}
      </ul>
    </section>
  );
}

/** Whose turn it is (or what is being waited for) and the clock. */
export function StatusBar({ view, text, mine }: { view: PlayerView; text: string; mine: boolean }) {
  const left = useCountdown(view.turnRemainingMs, view);
  const total = view.options.turnMs;
  const seconds = left === null ? null : Math.ceil(left / 1000);
  const late = left !== null && total !== null && left <= total / 3;
  return (
    <div className={cn("shrink-0 px-3.5 py-1.5", mine && "text-ink")} style={frame(mine ? "yellow" : "dark", "12px")}>
      <div className="flex items-center gap-2">
        <p className="line-clamp-2 min-w-0 flex-1 text-xl leading-tight" role="status">
          {text}
        </p>
        {seconds !== null && (
          <span
            role="timer"
            aria-label={`${seconds} segundos`}
            className={cn("rounded-full px-2 text-2xl leading-tight tabular-nums", late ? "bg-rose-700 text-white" : "bg-black/20")}
          >
            {seconds}
          </span>
        )}
      </div>
      {left !== null && total !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-black/30">
          <div
            className={cn("h-full transition-[width] duration-200 ease-linear", late ? "bg-rose-600" : mine ? "bg-ink" : "bg-pop-yellow")}
            style={{ width: `${Math.min(100, (left / total) * 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}
