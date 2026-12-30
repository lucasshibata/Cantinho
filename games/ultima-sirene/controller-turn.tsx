"use client";

import { Icon } from "@party-games/ui";
import { useState } from "react";
import type { PanelProps } from "./controller-props";
import { Action, Clock } from "./controller-ui";
import { dieIcon } from "./host-common";

/** The die that says who plays first. */
export function Order({ view, me, nameOf, send, locked }: PanelProps) {
  const { rolls, waiting } = view.order;
  const mine = rolls.find((r) => r.playerId === me.id)?.dice ?? [];
  const place = view.turnOrder.indexOf(me.id) + 1;
  const rolling = waiting.includes(me.id);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto text-center landscape:gap-2">
      <div className="w-full rounded-2xl bg-ink-2 px-3 py-2">
        <h2 className="text-3xl leading-tight text-pop-yellow">
          {place > 0 ? `Você é o ${place}º a jogar` : "Quem joga primeiro?"}
        </h2>
        <p className="text-lg leading-tight" aria-live="polite">
          {place > 0
            ? `Começa: ${nameOf(view.turnOrder[0] ?? "")}.`
            : rolling
              ? mine.length > 0
                ? "Empate! Joguem de novo."
                : "O maior número começa."
              : "Esperando os outros dados…"}
        </p>
      </div>
      {mine.length > 0 && (
        <p className="flex justify-center gap-2 text-8xl text-pop-yellow landscape:text-6xl">
          {mine.slice(-3).map((die, i) => (
            <Icon key={i} name={dieIcon(die)} label={`Dado ${die}`} />
          ))}
        </p>
      )}
      {rolling && (
        <>
          <Action tone="main" locked={locked} onClick={() => send({ type: "roll" })}>
            <span className="text-3xl">
              <Icon name="dice" /> Jogar o dado
            </span>
          </Action>
          <Clock remainingMs={view.remainingMs} stepSeq={view.stepSeq} />
        </>
      )}
    </div>
  );
}

/** There is no way back after it, so with energy left it asks once more. */
export function EndTurn({
  energy,
  send,
  locked,
}: Pick<PanelProps, "send" | "locked"> & { energy: number }) {
  const [asked, setAsked] = useState(false);
  const end = () => (energy > 0 && !asked ? setAsked(true) : void send({ type: "end_turn" }));
  return (
    <Action
      tone={asked ? "bad" : "good"}
      compact
      locked={locked}
      onClick={end}
      className="whitespace-nowrap"
    >
      {asked ? (
        <span>Encerrar? Sobram {energy}</span>
      ) : (
        <span>
          <Icon name="check" /> Encerrar turno
        </span>
      )}
    </Action>
  );
}
