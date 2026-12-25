"use client";
/** TV screen of the creature pick: the six legends, who took each one and who is still choosing. */
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { STAND_URL } from "./art";
import { MONSTER_NAMES } from "./constants";
import { EFFECTS_CSS, Effect, Hourglass } from "./host-effects";
import { useCountdown } from "./host-yield";
import { CreaturePortrait } from "./monster-badge";
import type { HostView, PickView } from "./types";

const TITLE: Record<PickView["stage"], string> = {
  ready: "Preparem-se!",
  open: "Escolha sua lenda!",
  done: "Lendas escolhidas!",
};

function Creature({
  index,
  owner,
  drawn,
  closed,
}: {
  index: number;
  owner: PublicPlayer | null;
  drawn: boolean;
  closed: boolean;
}) {
  return (
    <li className="relative flex min-h-0 flex-col items-center">
      <div className="relative min-h-0 w-full flex-1">
        <div className="absolute bottom-[1%] left-1/2 aspect-[2/1] h-[34%] -translate-x-1/2">
          <img
            src={owner ? STAND_URL.turn : STAND_URL.normal}
            alt=""
            draggable={false}
            className="size-full object-contain"
          />
        </div>
        {owner && (
          <div className="absolute left-1/2 top-0 aspect-square h-full -translate-x-1/2">
            <Effect id="fame" className="rdl-burst left-0 top-0 size-full" />
          </div>
        )}
        <CreaturePortrait
          key={owner ? "taken" : "free"}
          monsterIndex={index}
          pose={owner ? "ataca" : null}
          className={cn(
            "absolute bottom-[12%] left-1/2 h-[88%] -translate-x-1/2 object-bottom",
            owner && "animate-pop-in",
            closed && !owner && "opacity-40 grayscale",
          )}
        />
      </div>
      <div
        className={cn(
          "relative z-10 flex w-[92%] shrink-0 flex-col items-center px-[1.5dvh] py-[1.2dvh] leading-tight text-white [--frame:2.7dvh]",
          owner ? "rdl-plateTurn" : "rdl-plate",
          closed && !owner && "opacity-60",
        )}
      >
        <span className="text-[3.3dvh]">{MONSTER_NAMES[index]}</span>
        <span className="flex h-[3.6dvh] max-w-full items-center gap-[0.7dvh] text-[2.7dvh] text-amber-300">
          {owner ? (
            <>
              <InlineAvatar player={owner} />
              <span className="truncate">{owner.name}</span>
              {drawn && <span className="shrink-0 text-[1.9dvh] text-white/85">(sorteio)</span>}
            </>
          ) : (
            <span className="text-white/85">{closed ? "Ficou de fora" : "Livre"}</span>
          )}
        </span>
      </div>
    </li>
  );
}

export function PickScreen({
  view,
  pick,
  byId,
}: {
  view: HostView;
  pick: PickView;
  byId: Map<string, PublicPlayer>;
}) {
  const left = useCountdown(pick.remainingMs);
  const seconds = Math.ceil((left ?? 0) / 1000);
  const missing = view.seats.filter((s) => !s.removed && !pick.pickedIds.includes(s.playerId));
  return (
    <div className="flex h-[calc(100dvh-9.5rem)] min-h-0 flex-col items-center gap-[1.5dvh]">
      <style>{EFFECTS_CSS}</style>
      <div
        className="rdl-sign relative flex shrink-0 items-center gap-[2.2dvh] px-[4.4dvh] py-[1.5dvh] text-[4.4dvh] leading-none text-[#3a2412] [--frame:2.4dvh]"
        role="status"
      >
        {TITLE[pick.stage]}
        {pick.stage !== "done" && (
          <span className="flex items-center gap-[0.9dvh] tabular-nums">
            <Hourglass className="h-[1.2em]" />
            {seconds}
          </span>
        )}
      </div>
      <ul className="grid min-h-0 w-full max-w-[96rem] flex-1 grid-cols-3 grid-rows-[repeat(2,minmax(0,1fr))] gap-x-[3dvh] gap-y-[1.2dvh]">
        {MONSTER_NAMES.map((name, i) => {
          const seat = view.seats.find(
            (s) => s.monsterIndex === i && pick.pickedIds.includes(s.playerId),
          );
          return (
            <Creature
              key={name}
              index={i}
              owner={seat ? (byId.get(seat.playerId) ?? null) : null}
              drawn={seat !== undefined && pick.drawnIds.includes(seat.playerId)}
              closed={pick.stage === "done"}
            />
          );
        })}
      </ul>
      <p className="flex h-[4.7dvh] shrink-0 items-center gap-[1.8dvh] whitespace-nowrap rounded-full bg-ink-2/85 px-[2.4dvh] text-[2.4dvh] text-white">
        {missing.length === 0 ? (
          "A partida vai começar!"
        ) : (
          <>
            Quem tocar primeiro no celular fica com ela. Faltam:
            {missing.map((s) => {
              const player = byId.get(s.playerId);
              return (
                player && (
                  <span key={s.playerId} className="inline-flex items-center gap-[0.6dvh]">
                    <InlineAvatar player={player} />
                    <span className="max-w-[13.3dvh] truncate">{player.name}</span>
                  </span>
                )
              );
            })}
          </>
        )}
      </p>
    </div>
  );
}
