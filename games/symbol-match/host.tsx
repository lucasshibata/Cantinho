"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, PlayerAvatar, cn, playClip, usePreloadClips } from "@party-games/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ART, HOST_ART, hostPose, leaderId } from "./art";
import { CardView } from "./card-view";
import { Art, Mascot, SymbolMatchStyles, usePreloadArt } from "./look";
import { PileStack } from "./pile-view";
import { SOUND_URLS, soundsFor } from "./sounds";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

/** Same length as the `sm-burst` animation. */
const MATCH_MS = 1_900;

/** True for a moment after the center card changes. */
function useJustMatched(seq: number | null): boolean {
  const [doneSeq, setDoneSeq] = useState<number | null>(null);
  useEffect(() => {
    if (seq === null) return;
    const id = setTimeout(() => setDoneSeq(seq), MATCH_MS);
    return () => clearTimeout(id);
  }, [seq]);
  return seq !== null && doneSeq !== seq;
}

/** Plays the sounds of each view change (nothing on the first view, so a reloaded TV stays quiet). */
function useViewSounds(view: HostView): void {
  usePreloadClips(SOUND_URLS);
  const previous = useRef(view);
  useEffect(() => {
    for (const clip of soundsFor(previous.current, view)) playClip(clip);
    previous.current = view;
  }, [view]);
}

function Standings({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const matcherId = view.lastMatch?.playerId;
  const leader = view.phase === "ready" ? null : leaderId(view.players);
  return (
    <ul className="flex w-full max-w-[110rem] flex-wrap items-end justify-center gap-[1rem]">
      {view.players.map((info) => {
        const player = byId.get(info.playerId);
        if (!player) return null;
        const justPlayed = view.phase === "playing" && matcherId === info.playerId;
        return (
          <li
            key={justPlayed ? `${info.playerId}:${view.lastMatch?.seq}` : info.playerId}
            className={cn(
              "relative flex w-[11.5rem] flex-col items-center gap-[0.4rem] rounded-2xl bg-ink-2/85 px-[0.9rem] pb-[0.6rem] pt-[0.8rem]",
              justPlayed && "animate-pop-in",
              info.lockedOut && "bg-rose-800/90",
              view.winnerId === info.playerId && "ring-4 ring-pop-yellow",
            )}
            style={justPlayed ? { boxShadow: `0 0 0 4px ${player.color}` } : undefined}
          >
            {leader === info.playerId && (
              <Art
                src={ART.crown}
                className="absolute -left-[0.9rem] -top-[1.1rem] w-[3.75rem] -rotate-12"
              />
            )}
            <div className="relative">
              <PileStack count={info.cardsLeft} color={player.color} size="md" />
              {info.lockedOut && (
                <Art
                  src={ART.wrong}
                  className="animate-pop-in absolute bottom-0 left-0 h-[5.5rem] w-[5.5rem]"
                />
              )}
            </div>
            <div className="flex w-full items-center gap-[0.5rem]">
              <PlayerAvatar player={player} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[1.2rem] font-bold">{player.name}</span>
            </div>
            <span className="text-[1rem] font-bold text-white/85">
              {info.lockedOut
                ? "Errou! Esperando…"
                : info.cardsLeft === 0
                  ? "Pilha vazia!"
                  : `Faltam ${info.cardsLeft} ${info.cardsLeft === 1 ? "carta" : "cartas"}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Comic burst with a player's face in the middle. */
function Burst({
  src,
  player,
  text,
  className,
}: {
  src: string;
  player: PublicPlayer;
  text: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center bg-contain bg-center bg-no-repeat",
        className,
      )}
      style={{ backgroundImage: `url("${src}")` }}
    >
      <PlayerAvatar player={player} size="lg" />
      <span className="text-[1.6rem] font-black leading-tight text-ink">{text}</span>
    </div>
  );
}

export default function SymbolMatchHost({ view, players }: HostViewProps<HostView>) {
  usePreloadArt(HOST_ART);
  useViewSounds(view);
  const byId = new Map(players.map((p) => [p.id, p]));
  const left = useCountdown(view.remainingMs, view.phase);
  const justMatched = useJustMatched(view.lastMatch?.seq ?? null);
  const winner = view.winnerId ? byId.get(view.winnerId) : undefined;
  const matcher = view.lastMatch ? byId.get(view.lastMatch.playerId) : undefined;
  const wrongId = view.players.find((p) => p.lockedOut)?.playerId;
  const wrong = wrongId ? byId.get(wrongId) : undefined;
  const playing = view.phase === "playing";

  let icon: string = ART.magnifier;
  let headline: ReactNode = "Ache o desenho igual na carta do meio!";
  if (view.phase === "ready") {
    icon = ART.hourglass;
    headline = `Prepare-se… ${left !== null ? Math.ceil(left / 1000) : ""}`;
  } else if (view.phase === "final") {
    icon = ART.trophy;
    headline = winner ? `${winner.name} esvaziou a pilha!` : "Fim de jogo";
  } else if (matcher) {
    icon = ART.right;
    headline = (
      <span key={view.lastMatch?.seq} className="animate-pop-in inline-block">
        <InlineAvatar player={matcher} /> {matcher.name} achou! A carta dele desceu.
      </span>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1rem]">
      <SymbolMatchStyles />
      <div className="sm-sign flex items-center gap-[0.9rem] whitespace-nowrap text-[1.9rem] font-black text-ink">
        <Art src={icon} className="h-[2.9rem]" />
        {headline}
      </div>

      <div className="flex items-center justify-center gap-[2rem]">
        <Mascot pose={hostPose(view, justMatched)} className="w-[22rem]" />

        <div className="sm-table flex flex-col items-center gap-[0.4rem]">
          <span className="text-[1.1rem] font-black uppercase leading-none tracking-[0.4em] text-emerald-100">
            Mesa
          </span>
          <CardView
            key={view.lastMatch?.seq ?? 0}
            card={view.center}
            label="Carta da mesa"
            className="animate-card-drop w-[min(36vh,80vw)]"
            style={
              matcher && playing
                ? { boxShadow: `0 8px 0 0 rgb(0 0 0 / 0.35), 0 0 0 0.55rem ${matcher.color}` }
                : undefined
            }
          />
        </div>

        {/* Same width as the mascot, so the table stays in the center. */}
        <div className="relative h-[20rem] w-[22rem]">
          {playing && matcher && !wrong && justMatched && (
            <Burst
              key={view.lastMatch?.seq}
              src={ART.matchBurst}
              player={matcher}
              text="Achou!"
              className="sm-burst"
            />
          )}
          {playing && wrong && (
            <Burst
              key={wrong.id}
              src={ART.wrongBurst}
              player={wrong}
              text="Errou!"
              className="animate-pop-in"
            />
          )}
        </div>
      </div>

      <Standings view={view} byId={byId} />
    </div>
  );
}
