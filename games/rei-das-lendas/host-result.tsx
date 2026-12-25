"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { ART } from "./art";
import { MONSTER_NAMES, WINNER_BONUS } from "./constants";
import { DieView } from "./die-view";
import { EFFECTS_CSS, Effect } from "./host-effects";
import { CreaturePortrait } from "./monster-badge";
import type { EndReason, HostView, Resolution } from "./types";

const END_REASON: Record<EndReason, string> = {
  fame: "chegou à Fama máxima e virou o Rei das Lendas!",
  last_standing: "foi a última lenda de pé!",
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
      className="rdl-scroll relative flex flex-col items-center gap-[0.7cqw] px-[4cqw] py-[3.1cqw] [--frame:3cqw]"
      role="status"
    >
      <div className="flex flex-wrap items-center justify-center gap-x-[1.2cqw] gap-y-[0.4cqw]">
        <span className="flex items-center gap-[0.6cqw] text-[1.8cqw] font-black text-[#3a2412]">
          {who && <InlineAvatar player={who} />}
          <span className="max-w-[14cqw] truncate">{who?.name ?? "Jogador"}</span>
        </span>
        <span className="flex gap-[0.6cqw]">
          {resolution.faces.map((face, i) => (
            <DieView key={i} face={face} size="3.2cqw" />
          ))}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-[0.6cqw] text-[1.6cqw] font-black">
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

/** The winner in front of the throne, between two braziers. */
function WinnerScene({ monsterIndex }: { monsterIndex: number }) {
  return (
    <div className="relative h-[34rem] w-[30rem] shrink-0" aria-hidden>
      <div className="absolute inset-x-0 top-[1rem] grid place-items-center">
        <div className="relative size-[30rem]">
          <Effect id="rays" className="rdl-rays inset-0 size-full" />
        </div>
      </div>
      <img src={ART.banner} alt="" className="absolute -left-[1rem] top-[1rem] h-[15rem]" />
      <img src={ART.banner} alt="" className="absolute -right-[1rem] top-[1rem] h-[15rem]" />
      <img src={ART.throne} alt="" className="absolute left-[6.5rem] top-0 h-[23rem] w-[17rem]" />
      <img src={ART.brazier} alt="" className="absolute bottom-[2rem] left-0 h-[13rem]" />
      <img src={ART.brazier} alt="" className="absolute bottom-[2rem] right-0 h-[13rem]" />
      <CreaturePortrait
        monsterIndex={monsterIndex}
        className="absolute bottom-0 left-[5rem] size-[20rem] object-bottom"
      />
      <img src={ART.trophy} alt="" className="absolute -bottom-[1rem] right-[4.5rem] h-[8rem]" />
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
  const champion = ranked.find((seat) => view.winnerIds.includes(seat.playerId));
  const reason = view.endReason;
  return (
    <div className="flex w-full items-center justify-center gap-[3rem]">
      <style>{EFFECTS_CSS}</style>
      {champion && <WinnerScene monsterIndex={champion.monsterIndex} />}
      <div className="flex w-full max-w-4xl flex-col items-center gap-4">
        <h2 className="text-center text-5xl font-black text-amber-300">
          <Icon name="crown" />{" "}
          {winners.length > 0 ? `Rei das Lendas: ${winners.join(" e ")}` : "Fim de jogo"}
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
              <th className="px-3 text-left">Lenda</th>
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
                    {!seat.alive && (
                      <img src={ART.tombstone} alt="derrotado" className="ml-2 inline h-[1.5em]" />
                    )}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {seat.alive ? seat.hp : "-"}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{seat.fame}</td>
                  <td className="rounded-r-2xl px-3 py-3 text-right text-3xl font-black tabular-nums">
                    {seat.fame + (winner ? WINNER_BONUS : 0)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
