"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { PERKS, PERK_IDS } from "./constants";
import { PERK_ICON } from "./glyphs";
import { Face, playerOf } from "./host-common";
import type { HostView } from "./types";

/** Over the map while everybody picks a bonus on the phone: who is still missing is bright. */
export function Determination({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const waiting = view.determination?.waiting ?? [];
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center">
      <div className="flex max-w-[60rem] animate-pop-in flex-col items-center gap-[1rem] rounded-3xl bg-ink px-[2.5rem] py-[1.5rem] text-center ring-4 ring-pop-yellow motion-reduce:animate-none">
        <h2 className="title-pop text-[2.6rem]">Determinação</h2>
        <p className="text-[1.8rem] leading-tight">
          Cada um escolhe no celular um bônus que vale até o fim.
        </p>
        <ul className="grid grid-cols-3 gap-[1rem]">
          {PERK_IDS.map((id) => (
            <li key={id} className="flex flex-col items-center gap-[0.3rem] rounded-2xl bg-ink-2 p-[1rem]">
              <Icon name={PERK_ICON[id]} className="text-[3rem] text-pop-cyan" />
              <span className="text-[2rem] leading-none text-pop-yellow">{PERKS[id].name}</span>
              <span className="text-[1.4rem] leading-tight">{PERKS[id].text}</span>
            </li>
          ))}
        </ul>
        <ul className="flex flex-wrap justify-center gap-[1rem] text-[1.6rem]">
          {view.survivors
            .filter((s) => s.status !== "dead")
            .map((s) => {
              const missing = waiting.includes(s.playerId);
              const player = playerOf(players, s.playerId);
              return (
                <li key={s.playerId} className={cn("flex items-center gap-[0.4rem]", !missing && "opacity-50")}>
                  <Face player={player} />
                  <span className="max-w-[12rem] truncate">{player?.name ?? "Jogador"}</span>
                  {!missing && <Icon name="check" label="Já escolheu" className="text-pop-lime" />}
                </li>
              );
            })}
        </ul>
      </div>
    </div>
  );
}
