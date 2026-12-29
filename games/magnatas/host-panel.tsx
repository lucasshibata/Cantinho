"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { ART } from "./art";
import { propertyAt } from "./board";
import { Face, GONE_COLOR, nameIn, playerOf, useCountdown } from "./host-common";
import { clockText, groupChips } from "./host-logic";
import { Mark, Token } from "./look";
import { describeEvent, money } from "./text";
import { propertyColor, propertyGroupName } from "./theme";
import type { HostView, SeatInfo } from "./types";

const DELTA_MS = 2_500;

/** The last change of an amount, for a short while. */
function useDelta(value: number): { amount: number; key: number } {
  const [state, setState] = useState({ value, amount: 0, key: 0 });
  if (state.value !== value) setState({ value, amount: value - state.value, key: state.key + 1 });
  useEffect(() => {
    if (state.amount === 0) return;
    const id = setTimeout(() => setState((s) => ({ ...s, amount: 0 })), DELTA_MS);
    return () => clearTimeout(id);
  }, [state.amount, state.key]);
  return state;
}

function Row({ seat, view, player }: { seat: SeatInfo; view: HostView; player: PublicPlayer | undefined }) {
  const delta = useDelta(seat.cash);
  const turn = view.turnId === seat.playerId;
  const debt = view.debt?.debtorId === seat.playerId ? view.debt : null;
  return (
    <li
      className={cn(
        "relative flex h-[4.2rem] shrink-0 items-center gap-[0.5rem] rounded-2xl border-l-[0.5rem] px-[0.5rem] transition-colors",
        debt ? "bg-rose-700 text-white" : turn ? "bg-pop-yellow text-ink" : "bg-ink-2/90 text-white",
        seat.out && "opacity-45",
      )}
      style={{ borderColor: player?.color ?? GONE_COLOR }}
    >
      <span className="text-[1.8rem] leading-none">
        <Face player={player} className={cn(player && !player.connected && "opacity-40 grayscale")} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-[0.4rem] text-[1.4rem] leading-none">
          <span className="truncate">{player?.name ?? "Jogador"}</span>
          {seat.jailed && !seat.out && <Mark src={ART.jail} label="Preso" />}
          {player && !player.connected && <Icon name="plug" label="Sem conexão" className="shrink-0" />}
        </p>
        <p className="mt-[0.3rem] flex items-center gap-[0.5rem] text-[1.8rem] leading-none">
          <span className="shrink-0 tabular-nums">{money(seat.cash)}</span>
          {seat.out ? (
            <span className="text-[1.15rem]">{seat.out === "bankrupt" ? "Faliu" : "Desistiu"}</span>
          ) : debt ? (
            <span className="truncate text-[1.15rem]">Falta {money(debt.missing)}</span>
          ) : (
            // One mark per group with something; the complete ones are bigger.
            <span className="flex min-w-0 flex-wrap items-center gap-[0.2rem]">
              {groupChips(view.properties, seat.playerId).map((chip) => (
                <span
                  key={chip.id}
                  className={cn("shrink-0 rounded-sm", chip.complete ? "h-[0.95rem] w-[1.3rem] border-2 border-white" : "size-[0.75rem] border border-ink/60")}
                  style={{ background: propertyColor(propertyAt(chip.id)) }}
                  title={`${propertyGroupName(propertyAt(chip.id))}: ${chip.owned}`}
                />
              ))}
            </span>
          )}
        </p>
      </div>
      {seat.token !== null && <Token token={seat.token} color={player?.color ?? GONE_COLOR} className="h-[3.6rem]" />}
      {delta.amount !== 0 && (
        <span
          key={delta.key}
          className={cn("absolute right-[4rem] top-[0.3rem] animate-pop-in rounded-full px-[0.4rem] text-[1.3rem] leading-tight text-white", delta.amount > 0 ? "bg-emerald-600" : "bg-rose-600")}
        >
          {delta.amount > 0 ? "+" : ""}
          {money(delta.amount)}
        </span>
      )}
    </li>
  );
}

function Header({ view }: { view: HostView }) {
  const left = useCountdown(view.matchRemainingMs, 0);
  return (
    <header className="flex shrink-0 items-center justify-between gap-[1rem] rounded-2xl bg-ink-3 px-[0.8rem] py-[0.3rem] text-[1.5rem] leading-tight text-white">
      <span>Rodada {view.round}</span>
      {view.lastRound ? (
        <span className="rounded-full bg-rose-600 px-[0.8rem]">Última rodada!</span>
      ) : (
        <span className="tabular-nums">
          {left === null ? "Clássico" : (
            <>
              <Mark src={ART.hourglass} /> {clockText(left)}
            </>
          )}
        </span>
      )}
    </header>
  );
}

export function SidePanel({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const nameOf = nameIn(players);
  const history = view.log.slice(-4).reverse();
  return (
    <>
      <Header view={view} />
      <ol className="flex shrink-0 flex-col gap-[0.35rem]" aria-label="Jogadores">
        {view.seats.map((seat) => (
          <Row key={seat.playerId} seat={seat} view={view} player={playerOf(players, seat.playerId)} />
        ))}
      </ol>
      <ul className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-ink/75 px-[0.7rem] py-[0.3rem] text-white" aria-label="Últimos acontecimentos">
        {history.map((entry, i) => (
          <li key={entry.seq} className={cn("leading-tight", i === 0 ? "py-[0.15rem] text-[1.25rem]" : "py-[0.1rem] text-[1.05rem] text-white/75")}>
            {describeEvent(entry, nameOf)}
          </li>
        ))}
      </ul>
    </>
  );
}
