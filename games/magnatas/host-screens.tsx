"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { spaceAt } from "./board";
import { ORDER_MS } from "./constants";
import { ClockBar, Face, nameIn, playerOf } from "./host-common";
import { Deed } from "./host-deed";
import { listText, money, optionLines } from "./text";
import type { HostView } from "./types";

interface ScreenProps {
  view: HostView;
  players: readonly PublicPlayer[];
}

export function Setup({ view }: { view: HostView }) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-[1rem] text-white">
      <h2 className="title-pop text-[3rem]">Magnatas</h2>
      <p className="text-[2.2rem] leading-tight">O VIP está escolhendo as opções</p>
      <dl className="flex w-full flex-col gap-[0.6rem]">
        {optionLines(view.options).map((line) => (
          <div key={line.label} className="rounded-2xl bg-ink-2/90 px-[1.5rem] py-[0.6rem]">
            <div className="flex items-baseline justify-between gap-[1rem] text-[2rem] leading-tight">
              <dt>{line.label}</dt>
              <dd className="text-right text-pop-yellow">{line.value}</dd>
            </div>
            <dd className="text-[1.4rem] leading-tight text-white/85">{line.hint}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Order({ view, players }: ScreenProps) {
  const step = (ORDER_MS * 0.65) / Math.max(1, view.seats.length);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-[1rem] text-white">
      <h2 className="text-[3rem] leading-none">Ordem dos turnos</h2>
      <ol className="flex w-full flex-col gap-[0.5rem]">
        {view.seats.map((seat, i) => {
          const player = playerOf(players, seat.playerId);
          return (
            <li
              key={seat.playerId}
              className="flex animate-pop-in items-center gap-[1rem] rounded-2xl bg-ink-2/90 px-[1.5rem] py-[0.4rem] text-[2.6rem]"
              style={{ animationDelay: `${i * step}ms` }}
            >
              <span className="w-[2em] text-pop-yellow">{i + 1}º</span>
              <Face player={player} />
              <span className="min-w-0 flex-1 truncate">{player?.name ?? "Jogador"}</span>
              <span className="tabular-nums">{money(seat.cash)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AuctionScreen({ view, players }: ScreenProps) {
  const { auction } = view;
  if (!auction) return null;
  const leader = playerOf(players, auction.leaderId);
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-[1.5rem] bg-ink p-[2rem] text-white">
      <h2 className="text-balance text-center text-[3.5rem] leading-none text-pop-yellow">Leilão de {spaceAt(auction.property).name}</h2>
      <div className="flex items-center justify-center gap-[4rem]">
        <div className="text-[1.8rem]">
          <Deed id={auction.property} />
        </div>
        <div className="flex w-[32rem] flex-col items-center gap-[1rem] text-center">
          <p className="text-[2.2rem] leading-none">Lance atual</p>
          <p key={auction.price} className="animate-pop-in text-[10rem] leading-none tabular-nums">
            {money(auction.price)}
          </p>
          <p className="flex max-w-full items-center gap-[0.5rem] text-[3rem] leading-tight">
            {auction.leaderId === null ? (
              "Sem lances ainda"
            ) : (
              <>
                <Face player={leader} />
                <span className="truncate">{leader?.name ?? "Jogador"}</span>
              </>
            )}
          </p>
          <ClockBar remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} className="text-[5rem]" />
          <p className="text-[1.8rem] leading-tight text-white/85">Dê seus lances pelo celular</p>
        </div>
      </div>
    </div>
  );
}

const OUT_TEXT = { bankrupt: "Faliu", quit: "Desistiu" } as const;

export function Final({ view, players }: ScreenProps) {
  const nameOf = nameIn(players);
  const winners = view.standings.filter((s) => s.place === 1).map((s) => nameOf(s.playerId));
  const title =
    winners.length === 0 ? "Fim de jogo" : winners.length === 1 ? `${winners[0]} venceu!` : `${listText(winners)} venceram!`;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-[1.2rem] text-white">
      <Icon name="trophy" className="text-[5rem] text-pop-yellow" />
      <h2 className="animate-pop-in text-balance text-center text-[4rem] leading-none text-pop-yellow">{title}</h2>
      <table className="w-full border-separate border-spacing-y-[0.35rem] text-[1.9rem] leading-tight">
        <thead className="text-[1.4rem]">
          <tr>
            {["Lugar", "Jogador", "Patrimônio", "Dinheiro", "Terrenos", "Construções"].map((label, i) => (
              <th key={label} className={cn("px-[0.8rem] font-normal", i < 2 ? "text-left" : "text-right")}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {view.standings.map((row) => (
            <tr key={row.playerId} className={row.place === 1 ? "bg-pop-yellow text-ink" : "bg-ink-2/90"}>
              <td className="rounded-l-2xl px-[0.8rem] py-[0.3rem]">{row.place === null ? "-" : `${row.place}º`}</td>
              <td className="px-[0.8rem]">
                <Face player={playerOf(players, row.playerId)} /> {nameOf(row.playerId)}
                {row.out && <span className="ml-[0.6rem] text-[1.3rem] opacity-80">({OUT_TEXT[row.out]})</span>}
              </td>
              <td className="px-[0.8rem] text-right text-[2.3rem] tabular-nums">{money(row.worth)}</td>
              <td className="px-[0.8rem] text-right tabular-nums">{money(row.cash)}</td>
              <td className="px-[0.8rem] text-right tabular-nums">{money(row.land)}</td>
              <td className="rounded-r-2xl px-[0.8rem] text-right tabular-nums">{money(row.buildings)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
