"use client";

import { cn } from "@party-games/ui";
import { useEffect } from "react";
import { OPTION_LETTERS } from "./constants";
import { CannotPlay } from "./controller-answer";
import { Message, vibrate } from "./controller-message";
import { OPTION_LOOK, OptionShape } from "./look";
import type { MyStanding, PlayerView } from "./types";

export function Standing({ me }: { me: MyStanding }) {
  return (
    <p>
      {me.rank}º de {me.totalPlayers} · {me.points} pontos
    </p>
  );
}

export function Result({ view }: { view: Extract<PlayerView, { phase: "reveal" }> }) {
  const { canPlay, myAnswer, correct, step, me } = view;
  const right = myAnswer === correct;

  useEffect(() => {
    if (canPlay) vibrate(right ? [40, 40, 80] : 200);
  }, [canPlay, right, step]);

  if (!canPlay) return <CannotPlay spectator={me === null} />;

  const look = OPTION_LOOK[correct];
  return (
    <Message
      icon={right ? "checkCircle" : myAnswer === null ? "hourglass" : "cross"}
      iconClassName={right ? "text-emerald-300" : "text-rose-400"}
      title={right ? "Você acertou!" : myAnswer === null ? "Você não respondeu" : "Você errou"}
    >
      <p className={cn("text-4xl font-black", right ? "text-emerald-300" : "text-white")}>
        +{view.gained}
      </p>
      {me && <Standing me={me} />}
      <div
        className="mt-3 flex items-center gap-3 rounded-2xl p-3 text-left"
        style={{ background: look.fill, color: look.text }}
      >
        <OptionShape option={correct} className="size-12" />
        <span className="min-w-0">
          <span className="block text-sm font-bold">Resposta certa: {OPTION_LETTERS[correct]}</span>
          <span className="block font-extrabold leading-tight">{view.options[correct]}</span>
        </span>
      </div>
    </Message>
  );
}
