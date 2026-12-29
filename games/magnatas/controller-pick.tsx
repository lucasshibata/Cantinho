"use client";

import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { buttonFrame, ICON, rowFrame } from "./art";
import { TOKENS } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action, Clock } from "./controller-ui";
import { Sign, Token } from "./look";

/** Choosing the piece: a tap only selects it, the button at the bottom makes it final. */
export function PickPanel({ view, me, players, nameOf, send, locked, explain }: PanelProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const mine = view.seats.find((s) => s.playerId === me.id);
  const playing = mine !== undefined;
  const token = mine?.token ?? null;
  const ownerOf = (i: number) => view.seats.find((s) => s.token === i);
  // Somebody may confirm it first: the selection falls and the title tells why.
  const lost = token === null && selected !== null ? ownerOf(selected) : undefined;
  const choice = lost ? null : selected;
  const missing = view.seats.filter((s) => s.token === null).length;

  const title = !playing
    ? "Os jogadores estão escolhendo as peças"
    : token !== null
      ? `Sua peça: ${TOKENS[token]?.name ?? ""}`
      : lost
        ? `${nameOf(lost.playerId)} pegou primeiro! Escolha outra`
        : "Escolha sua peça";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <h2 role="status" className={cn("shrink-0 text-center text-2xl leading-tight", lost && "text-rose-300", token !== null && "text-pop-yellow")}>
        {title}
      </h2>
      <Clock remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} />
      <div role="group" aria-label="Peças" className="grid min-h-0 flex-1 grid-cols-3 grid-rows-[repeat(4,minmax(0,1fr))] gap-1.5">
        {TOKENS.map(({ id, name }, i) => {
          const seat = ownerOf(i);
          const own = seat !== undefined && seat.playerId === me.id;
          const taken = seat !== undefined && !own;
          const on = own || choice === i;
          const color = own || choice === i ? me.color : players.find((p) => p.id === seat?.playerId)?.color;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              aria-disabled={taken || token !== null || !playing}
              onClick={() => {
                if (!playing || own) return;
                if (token !== null) return explain("Você já confirmou sua peça.");
                if (taken) return explain(`${name}: já é de ${nameOf(seat.playerId)}.`);
                setSelected(i);
              }}
              className="flex min-h-0 min-w-0 touch-manipulation select-none flex-col items-center text-white active:brightness-125"
              style={on ? buttonFrame("amber", "12px", "4px") : rowFrame()}
            >
              <span className={cn("flex min-h-0 w-full flex-1 justify-center", taken && "opacity-50")}>
                <Token token={i} color={color} className="h-full" />
              </span>
              <span className={cn("flex max-w-full shrink-0 items-center gap-1 text-base leading-none", taken && "text-rose-300")}>
                {taken && <Icon name="lock" className="shrink-0 text-sm" />}
                <span className="truncate">{taken ? nameOf(seat.playerId) : name}</span>
              </span>
            </button>
          );
        })}
      </div>
      {playing && token === null ? (
        <Action
          tone="main"
          locked={locked}
          reason={choice === null ? "Toque numa peça para escolher." : null}
          explain={explain}
          onClick={() => choice !== null && send({ type: "pick", token: choice })}
        >
          <Sign src={ICON.yes} /> {choice === null ? "Confirmar" : `Confirmar ${TOKENS[choice]?.name ?? ""}`}
        </Action>
      ) : (
        <p className="flex min-h-16 shrink-0 items-center justify-center text-center text-xl leading-tight">
          {view.pickDone || missing === 0 ? "A partida vai começar!" : missing === 1 ? "Falta 1 pessoa escolher…" : `Faltam ${missing} pessoas escolherem…`}
        </p>
      )}
    </div>
  );
}
