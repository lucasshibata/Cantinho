"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { useOrderDice, useOrderRolling } from "./dice";
import { Face, nameIn, playerOf } from "./host-common";
import type { HostView } from "./types";

/** The dice for the order of the turns; once settled, the list is in that order. */
export function Order({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const { rolls, waiting } = view.order;
  const { trayRef, die } = useOrderDice(view.order);
  // Who starts and who tied is only told after the dice land.
  const flying = useOrderRolling(view.order);
  const settled = !flying && view.turnOrder.length > 0;
  const rows = settled
    ? view.turnOrder.flatMap((id) => rolls.find((r) => r.playerId === id) ?? [])
    : rolls;
  const tied =
    !flying &&
    waiting.length > 0 &&
    rolls.some((r) => waiting.includes(r.playerId) && r.dice.length > 0);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1.2rem] text-center text-white">
      <h2 className="title-pop text-[3rem]">
        {settled ? "Ordem dos turnos" : "Quem joga primeiro?"}
      </h2>
      <p className="rounded-2xl bg-ink/85 px-[1.5rem] py-[0.3rem] text-[1.9rem] leading-tight">
        {settled
          ? "Vocês entram na cidade pelo bloco verde do mapa. É também a saída."
          : tied
            ? "Empate! Quem empatou joga de novo."
            : "Joguem o dado no celular. O maior número começa."}
      </p>
      <ul ref={trayRef} className="flex w-full max-w-[60rem] flex-col gap-[0.6rem]">
        {rows.map((roll, i) => {
          const rolling = waiting.includes(roll.playerId);
          return (
            <li
              key={roll.playerId}
              className={cn(
                "flex h-[5rem] items-center gap-[1rem] rounded-2xl bg-ink/85 px-[1.2rem] text-[2.2rem] leading-none",
                rolling && "ring-4 ring-pop-yellow",
              )}
            >
              {settled && <span className="w-[3rem] shrink-0 text-pop-yellow">{i + 1}º</span>}
              <Face player={playerOf(players, roll.playerId)} />
              <span className="min-w-0 flex-1 truncate text-left">
                {nameIn(players)(roll.playerId)}
              </span>
              {roll.dice.map((_, n) =>
                die(
                  roll.playerId,
                  n,
                  cn("text-[3.8rem]", n < roll.dice.length - 1 && "opacity-40"),
                ),
              )}
              {rolling && (
                <Icon name="hourglass" label="Falta jogar" className="text-[2rem] text-white/60" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
