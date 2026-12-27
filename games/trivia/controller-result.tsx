"use client";

import { cn } from "@party-games/ui";
import { useEffect } from "react";
import { ART, resultPose } from "./art";
import { OPTION_LETTERS } from "./constants";
import { CannotPlay } from "./controller-answer";
import { Message, vibrate } from "./controller-message";
import { Art, OPTION_LOOK, OptionShape } from "./look";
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
      pose={resultPose(view)}
      title={right ? "Você acertou!" : myAnswer === null ? "Você não respondeu" : "Você errou"}
    >
      <p
        className={cn(
          "flex items-center justify-center gap-3 text-5xl font-black",
          right ? "text-amber-300" : "text-white",
        )}
      >
        {myAnswer !== null && <Art src={right ? ART.right : ART.wrong} className="nt-pop size-14" />}
        +{view.gained}
      </p>
      {me && <Standing me={me} />}
      <div
        className={cn("mt-3 flex items-center gap-3 p-4 text-left [--f:1.2rem]", look.frame)}
        style={{ color: look.text }}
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
