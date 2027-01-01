"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, type IconName } from "@party-games/ui";
import { useState } from "react";
import { HARBOR, InfluenceCard } from "./look";
import type { SeatInfo } from "./types";

export type SeatRole = "actor" | "target" | "blocker" | null;

const ROLE_BADGE: Readonly<Record<Exclude<SeatRole, null>, { text: string; icon: IconName; className: string }>> = {
  actor: { text: "Declarou", icon: "chat", className: "bg-pop-pink text-white" },
  target: { text: "Alvo", icon: "target", className: "bg-rose-600 text-white" },
  blocker: { text: "Bloqueia", icon: "cross", className: "bg-pop-cyan text-ink" },
};

/** "+2" / "-3" that floats up when the coins change (nothing on the first view). */
function CoinDelta({ coins }: { coins: number }) {
  const [state, setState] = useState({ coins, delta: 0, key: 0 });
  // Derived state, adjusted while rendering.
  if (state.coins !== coins) setState({ coins, delta: coins - state.coins, key: state.key + 1 });
  if (state.delta === 0) return null;
  return (
    <span
      key={state.key}
      className={cn(
        "cv-coin pointer-events-none absolute -top-[0.6em] right-0 z-10 rounded-full bg-ink px-[0.4em] text-[1.7em] leading-tight tabular-nums",
        state.delta > 0 ? "text-pop-lime" : "text-rose-300",
      )}
    >
      {state.delta > 0 ? `+${state.delta}` : state.delta}
    </span>
  );
}

export function Seat({
  seat,
  player,
  role,
  choosing,
}: {
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  role: SeatRole;
  /** Choosing a card to lose or to keep. */
  choosing: boolean;
}) {
  // Losses that were already there when this seat showed up are not animated.
  const [initialLost] = useState(seat.revealed.length);
  const offline = !seat.gone && (seat.away || (player !== undefined && !player.connected));
  const badge = role ? ROLE_BADGE[role] : null;
  return (
    <div
      className={cn(
        "relative flex h-[11em] w-[15em] flex-col justify-between rounded-[1.2em] p-[0.6em] transition duration-300",
        seat.isTurn ? "bg-pop-yellow text-ink" : "bg-ink-2 text-white",
        choosing && "scale-105",
        seat.eliminated && "opacity-45",
      )}
      style={{
        boxShadow: `0 0 0 0.3em ${
          choosing || role === "target" ? "#fb3a5d" : role === "actor" ? "#ff2e93" : role === "blocker" ? "#00e5ff" : HARBOR.rope
        }`,
      }}
    >
      <div className="flex items-center gap-[0.5em]">
        {player ? (
          <InlineAvatar player={player} className={cn("text-[2.3em]", offline && "opacity-40 grayscale")} />
        ) : (
          <Icon name="exit" className="text-[2.3em]" />
        )}
        <span className="min-w-0 flex-1 truncate text-[1.7em] leading-[1.15]">{seat.name}</span>
        {offline && <Icon name="plug" label="Sem conexão" className="text-[1.6em]" />}
      </div>
      <div className="flex items-end justify-between">
        <div className="flex gap-[0.4em]">
          {Array.from({ length: seat.hidden }, (_, i) => (
            <InfluenceCard key={`hidden-${i}`} character={null} width="4em" />
          ))}
          {seat.revealed.map((character, i) => (
            <InfluenceCard
              key={`lost-${i}`}
              character={character}
              width="4em"
              lost
              className={i >= initialLost ? "cv-lost" : undefined}
            />
          ))}
        </div>
        <div className="relative text-right leading-none">
          <CoinDelta coins={seat.coins} />
          {seat.eliminated ? (
            <span className="flex flex-col items-end gap-[0.2em]">
              <Icon name="skull" className="text-[2.2em]" />
              <span className="text-[1.5em]">{seat.gone ? "saiu" : seat.place ? `${seat.place}º lugar` : "fora"}</span>
            </span>
          ) : (
            <span className="flex items-center gap-[0.25em] text-[2.4em] tabular-nums" aria-label={`${seat.coins} moedas`}>
              <Icon name="coins" /> {seat.coins}
            </span>
          )}
        </div>
      </div>
      {badge && (
        <span
          className={cn(
            "absolute -left-[0.4em] -top-[0.8em] flex animate-pop-in items-center gap-[0.25em] whitespace-nowrap rounded-full px-[0.6em] py-[0.1em] text-[1.35em] leading-tight",
            badge.className,
          )}
        >
          <Icon name={badge.icon} /> {badge.text}
        </span>
      )}
      {seat.reaction && (
        <span
          className={cn(
            "absolute -right-[0.4em] -top-[0.8em] flex items-center gap-[0.25em] whitespace-nowrap rounded-full px-[0.6em] py-[0.1em] text-[1.35em] leading-tight",
            seat.reaction === "passed" ? "bg-emerald-600 text-white" : "bg-white text-ink",
          )}
        >
          <Icon name={seat.reaction === "passed" ? "check" : "hourglass"} className={cn(seat.reaction === "thinking" && "animate-pulse")} />
          {/* No room for the word next to another badge. */}
          <span className={cn(badge && "sr-only")}>{seat.reaction === "passed" ? "passou" : "pensando"}</span>
        </span>
      )}
    </div>
  );
}
