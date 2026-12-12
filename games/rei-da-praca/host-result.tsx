"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { MONSTER_NAMES, WINNER_BONUS } from "./constants";
import { DieView } from "./die-view";
import type { EndReason, HostView, Resolution } from "./types";

const END_REASON: Record<EndReason, string> = {
  fame: "chegou à Fama máxima e virou o Rei da Praça!",
  last_standing: "foi o último monstro de pé!",
  no_survivors: "caiu por último, no meio da confusão!",
  abandoned: "A partida acabou porque os jogadores saíram.",
};

/** Summary of the last resolved roll (shown for a few seconds after it happens). */
export function ResolutionSummary({
  resolution,
  byId,
}: {
  resolution: Resolution;
  byId: Map<string, PublicPlayer>;
}) {
  const who = byId.get(resolution.playerId);
  const chips: { key: string; text: string; tone: string; icon: "star" | "heart" | "zap" }[] = [];
  if (resolution.fame > 0)
    chips.push({
      key: "f",
      text: `+${resolution.fame} Fama`,
      tone: "bg-amber-300 text-ink",
      icon: "star",
    });
  if (resolution.healed > 0)
    chips.push({
      key: "h",
      text: `+${resolution.healed} Vida`,
      tone: "bg-pink-400 text-ink",
      icon: "heart",
    });
  if (resolution.energy > 0)
    chips.push({
      key: "e",
      text: `+${resolution.energy} Energia`,
      tone: "bg-yellow-300 text-ink",
      icon: "zap",
    });
  return (
    <div
      className="flex flex-col items-center gap-3 rounded-3xl bg-ink-3/95 p-4 ring-4 ring-amber-300"
      role="status"
    >
      <div className="flex items-center gap-2 text-3xl font-black text-white">
        {who && <InlineAvatar player={who} />} {who?.name ?? "Jogador"} resolveu
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {resolution.faces.map((face, i) => (
          <DieView key={i} face={face} size="3rem" />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 text-2xl font-black">
        {chips.map((c) => (
          <span
            key={c.key}
            className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1", c.tone)}
          >
            <Icon name={c.icon} /> {c.text}
          </span>
        ))}
        {resolution.hits.map((hit) => {
          const target = byId.get(hit.targetId);
          return (
            <span
              key={hit.targetId}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-3 py-1",
                hit.eliminated
                  ? "bg-rose-800 text-white"
                  : hit.blocked
                    ? "bg-sky-300 text-ink"
                    : "bg-rose-500 text-white",
              )}
            >
              {target && <InlineAvatar player={target} />}
              {hit.eliminated ? (
                <>
                  <Icon name="skull" /> nocaute!
                </>
              ) : hit.blocked ? (
                <>
                  <Icon name="armor" /> bloqueou
                </>
              ) : (
                <>
                  <Icon name="swords" /> -{hit.amount}
                </>
              )}
            </span>
          );
        })}
        {chips.length === 0 && resolution.hits.length === 0 && (
          <span className="rounded-full bg-ink-2/85 px-3 py-1 text-white">Nada aconteceu</span>
        )}
      </div>
    </div>
  );
}

/** Final ranking. */
export function Final({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const ranked = [...view.seats].sort((a, b) => {
    const aw = view.winnerIds.includes(a.playerId) ? 1 : 0;
    const bw = view.winnerIds.includes(b.playerId) ? 1 : 0;
    return bw - aw || b.fame - a.fame;
  });
  const winners = view.winnerIds.map((id) => byId.get(id)?.name ?? "Jogador");
  const reason = view.endReason;
  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-4">
      <h2 className="text-6xl font-black text-amber-300">
        <Icon name="crown" />{" "}
        {winners.length > 0 ? `Rei da Praça: ${winners.join(" e ")}` : "Fim de jogo"}
      </h2>
      {reason && (
        <p className="text-2xl font-bold text-white">
          {reason === "abandoned"
            ? END_REASON[reason]
            : `${winners.join(" e ")} ${END_REASON[reason]}`}
        </p>
      )}
      <table className="w-full border-separate border-spacing-y-2 text-2xl font-bold text-white">
        <thead>
          <tr className="text-lg uppercase tracking-wider text-white/85">
            <th className="px-3 text-left">#</th>
            <th className="px-3 text-left">Monstro</th>
            <th className="px-3 text-right">Vida</th>
            <th className="px-3 text-right">Fama</th>
            <th className="px-3 text-right">Pontos</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((seat, i) => {
            const p = byId.get(seat.playerId);
            const winner = view.winnerIds.includes(seat.playerId);
            return (
              <tr
                key={seat.playerId}
                className={cn(winner ? "bg-amber-300 text-ink" : "bg-ink-2/85")}
              >
                <td className="rounded-l-2xl px-3 py-3 text-3xl font-black tabular-nums">
                  {i + 1}º
                </td>
                <td className="px-3 py-3 text-2xl font-black">
                  {p && <InlineAvatar player={p} />} {p?.name ?? "Jogador"}{" "}
                  <span className="text-lg font-semibold opacity-85">
                    ({MONSTER_NAMES[seat.monsterIndex % MONSTER_NAMES.length]})
                  </span>
                  {winner && <Icon name="crown" className="ml-2 inline" />}
                  {!seat.alive && <Icon name="skull" className="ml-2 inline" />}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{seat.alive ? seat.hp : "-"}</td>
                <td className="px-3 py-3 text-right tabular-nums">{seat.fame}</td>
                <td className="rounded-r-2xl px-3 py-3 text-right text-3xl font-black tabular-nums">
                  {seat.fame + (winner ? WINNER_BONUS : 0)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {view.nextInMs !== null && (
        <p className="text-xl font-semibold text-white/85">
          Placar da sala em {Math.ceil(view.nextInMs / 1000)} s
        </p>
      )}
    </div>
  );
}
