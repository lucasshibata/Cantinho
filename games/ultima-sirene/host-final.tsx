"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { CHARACTERS } from "./constants";
import { SurvivorFace } from "./glyphs";
import { Face, playerOf } from "./host-common";
import { RESULT_TEXT } from "./host-logic";
import type { HostView } from "./types";

const HEADERS = [
  "Sobrevivente",
  "Nível",
  "Zumbis eliminados",
  "Dano sofrido",
  "Reanimações",
  "Barulho",
  "Estado",
] as const;
const STATE_TEXT = { standing: "De pé", down: "Caído", dead: "Morto" } as const;

export function Final({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const text = view.result ? RESULT_TEXT[view.result] : { title: "Fim de jogo", detail: "" };
  return (
    <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col items-center justify-center gap-[1.2rem] text-center">
      <h2
        className={cn(
          "animate-pop-in text-[6rem] leading-none motion-reduce:animate-none",
          view.result === "won" ? "title-pop" : "text-rose-400",
        )}
      >
        {text.title}
      </h2>
      <p className="rounded-2xl bg-ink/85 px-[1.5rem] py-[0.3rem] text-[2.2rem] leading-tight">
        {text.detail}
      </p>
      <table className="w-full border-separate border-spacing-y-[0.35rem] text-[1.9rem] leading-tight">
        <thead className="text-[1.3rem]">
          <tr>
            {HEADERS.map((label, i) => (
              <th
                key={label}
                className={cn(
                  "bg-ink/85 px-[0.8rem] py-[0.2rem] font-normal",
                  i === 0 && "text-left",
                )}
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {view.survivors.map((s) => {
            const player = playerOf(players, s.playerId);
            const values = [
              s.level,
              s.stats.kills,
              s.stats.damageTaken,
              s.stats.revives,
              s.stats.noise,
              STATE_TEXT[s.status],
            ];
            return (
              <tr key={s.playerId} className="bg-ink/85">
                <td className="px-[0.8rem] py-[0.2rem] text-left">
                  <span className="flex items-center gap-[0.6rem]">
                    <SurvivorFace id={s.character} className="size-[3rem]" />
                    <Face player={player} />
                    {player?.name ?? "Jogador"}
                    <span className="text-[1.4rem] text-white/65">
                      {CHARACTERS[s.character].name}
                    </span>
                  </span>
                </td>
                {values.map((value, i) => (
                  <td key={i} className="px-[0.8rem]">
                    {value}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
