"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { Icon, InlineAvatar, PlayerAvatar, cn, useEventSound } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { useEffect } from "react";
import { AttackStage, preloadAttackArt } from "./attack-stage";
import { ATTACKS, attackFor } from "./attacks";
import { CardView, ELEMENT_LOOK } from "./card-view";
import { useCountdown } from "./use-countdown";
import type { HostPlayerInfo, HostView, Reason } from "./types";
import { isGameEvent } from "./types";

const REASON_TEXT: Record<Reason, (winnerElement: string, loserElement: string) => string> = {
  element: (w, l) => `${w} vence ${l}!`,
  value: () => "Mesmo elemento: o maior número vence!",
  draw: () => "Mesmo elemento e mesmo número: empate!",
};

function Scoreboard({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  return (
    <div className="flex items-center justify-center gap-10">
      {view.players.map((info, i) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        return (
          <div key={info.playerId} className="flex items-center gap-4">
            {i === 1 && <span className="mr-6 text-3xl font-black text-white/40">×</span>}
            <PlayerAvatar player={player} size="md" />
            <div>
              <div className="text-2xl font-black text-white">{player.name}</div>
              <div className="text-xl font-bold text-amber-300">
                {info.wins} {info.wins === 1 ? "vitória" : "vitórias"}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Choosing({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const left = useCountdown(view.remainingMs, view.round);
  return (
    <>
      <div className="flex items-end justify-center gap-16">
        {view.players.map((info: HostPlayerInfo) => {
          const player = byId.get(info.playerId);
          return (
            <div key={info.playerId} className="flex flex-col items-center gap-4">
              <CardView
                card={null}
                size="xl"
                className={cn(info.hasChosen && "[&>div]:bg-emerald-600 [&>div]:text-white")}
              />
              <div className="text-2xl font-black text-white">
                {info.hasChosen ? <><Icon name="checkCircle" /> Pronto!</> : "Escolhendo…"}
              </div>
              <div className="text-lg font-bold text-white/80">
                {player?.name} · {info.cardsLeft} cartas na mão
              </div>
            </div>
          );
        })}
      </div>
      {left !== null && (
        <div className="text-3xl font-black tabular-nums text-white/85">
          <Icon name="timer" /> {Math.ceil(left / 1000)}s
        </div>
      )}
    </>
  );
}

function Reveal({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const record = view.reveal;
  const [first, second] = record?.plays ?? [];
  if (!record || !first || !second) return null;
  const winnerPlay = record.plays.find((p) => p.playerId === record.winnerId);
  const loserPlay = record.plays.find((p) => p.playerId !== record.winnerId);
  const kind = attackFor(record);
  const text = kind
    ? ATTACKS[kind].caption
    : REASON_TEXT[record.reason](
        winnerPlay ? ELEMENT_LOOK[winnerPlay.card.element].label : "",
        loserPlay ? ELEMENT_LOOK[loserPlay.card.element].label : "",
      );
  const winner = record.winnerId ? byId.get(record.winnerId) : undefined;
  const label = (playerId: string, auto: boolean) => {
    const player = byId.get(playerId);
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="text-2xl font-black text-white">
          {player && <InlineAvatar player={player} />} {player?.name}
        </div>
        {auto && <div className="text-sm font-bold text-white/80">(carta sorteada: sem tempo)</div>}
      </div>
    );
  };
  const winnerIndex = record.winnerId === null ? null : record.winnerId === first.playerId ? 0 : 1;
  return (
    <AttackStage
      key={record.round}
      kind={kind}
      winnerIndex={winnerIndex}
      plays={[
        { card: first.card, label: label(first.playerId, first.auto) },
        { card: second.card, label: label(second.playerId, second.auto) },
      ]}
      footer={
        <>
          <div className="text-5xl font-black text-amber-300">
            {winner ? `${winner.name} venceu a rodada!` : "Empate!"}
          </div>
          <div className="text-2xl font-bold text-white/85">{text}</div>
        </>
      }
    />
  );
}

function Final({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const winner = view.winnerIds[0] ? byId.get(view.winnerIds[0]) : undefined;
  return (
    <>
      <div className="text-6xl font-black text-amber-300">
        {winner ? <><Icon name="trophy" /> {winner.name} venceu o duelo!</> : <><Icon name="handshake" /> Empate!</>}
      </div>
      <ul className="flex flex-wrap justify-center gap-4">
        {view.history.map((r) => {
          const w = r.winnerId ? byId.get(r.winnerId) : undefined;
          return (
            <li
              key={r.round}
              className="rounded-2xl bg-ink-2/85 px-5 py-3 text-center text-xl font-bold text-white"
            >
              <div className="text-sm text-white/80">Rodada {r.round}</div>
              {w ? (
                <span className="inline-flex items-center gap-1.5">
                  <InlineAvatar player={w} /> {w.name}
                </span>
              ) : (
                "Empate"
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function ElementalCardsHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  useEffect(preloadAttackArt, []);
  useEventSound(lastEvent, (event) => {
    if (!isGameEvent(event)) return null;
    if (event.type === "card_played") return "card";
    // The result sound plays from the reveal stage, timed with the attack animation.
    if (event.type === "reveal") return "whoosh";
    return "win";
  });
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1.75rem]">
      {view.phase !== "final" && (
        <div className="text-2xl font-black uppercase tracking-widest text-white/85">
          Rodada {view.round} de {view.totalRounds}
        </div>
      )}
      {view.phase === "choosing" && <Choosing view={view} byId={byId} />}
      {view.phase === "reveal" && <Reveal view={view} byId={byId} />}
      {view.phase === "final" && <Final view={view} byId={byId} />}
      <Scoreboard view={view} byId={byId} />
    </div>
  );
}
