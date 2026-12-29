"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { panelFrame } from "./art";
import { TOKENS } from "./constants";
import { ClockBar, Face, playerOf } from "./host-common";
import { Token } from "./look";
import type { HostView } from "./types";

/** The twelve pieces, who took each one and who is still choosing. Always the height the shell leaves: the pieces shrink. */
export function PickScreen({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const missing = view.seats.filter((s) => s.token === null);
  return (
    <div className="mx-auto flex h-[calc(100dvh-10rem)] w-[96rem] max-w-full text-white">
      <div className="flex size-full flex-col items-center gap-[0.8rem] px-[1rem] py-[0.4rem]" style={panelFrame("4rem", "2rem")}>
        <h2 className="shrink-0 text-[3rem] leading-none text-pop-yellow">{view.pickDone ? "Peças escolhidas!" : "Escolha sua peça no celular"}</h2>
        <ul className="grid min-h-0 w-full flex-1 grid-cols-6 grid-rows-[repeat(2,minmax(0,1fr))] gap-[0.8rem]">
          {TOKENS.map(({ id, name }, i) => {
            const seat = view.seats.find((s) => s.token === i);
            const player = playerOf(players, seat?.playerId);
            return (
              <li key={id} className={cn("flex min-h-0 min-w-0 flex-col items-center rounded-2xl p-[0.6rem]", seat ? "bg-ink" : "bg-ink/50", view.pickDone && !seat && "opacity-40")}>
                <span className="flex min-h-0 w-full flex-1 justify-center">
                  <Token key={seat ? "taken" : "free"} token={i} color={player?.color} className={cn("h-full", seat && "animate-pop-in")} />
                </span>
                <span className="mt-[0.3rem] shrink-0 text-[1.7rem] leading-none">{name}</span>
                <span className="mt-[0.4rem] flex h-[2.2rem] shrink-0 max-w-full items-center gap-[0.4rem] text-[1.7rem] leading-none text-pop-yellow">
                  {seat && (
                    <>
                      <Face player={player} />
                      <span className="truncate">{player?.name ?? "Jogador"}</span>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex h-[2.8rem] w-full shrink-0 items-center justify-center gap-[2rem] text-[1.8rem] leading-none">
          {view.pickDone ? (
            "A partida vai começar!"
          ) : (
            <>
              <ClockBar remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} className="w-[24rem] text-[2.4rem]" />
              <span className="flex items-center gap-[0.5rem]">
                Faltam:
                {missing.map((s) => (
                  <Face key={s.playerId} player={playerOf(players, s.playerId)} className="text-[2.2rem]" />
                ))}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
