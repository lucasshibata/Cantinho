"use client";

import { InlineAvatar, cn } from "@party-games/ui";
import { useState } from "react";
import { ART, ICON, rowFrame } from "./art";
import { propertyAt } from "./board";
import { currentRentText, groupProperties } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { Art, Sign, Token } from "./look";
import { money } from "./text";
import { propertyColor } from "./theme";
import type { PropertyInfo } from "./types";

const BANK = "";

function Owned({ items, all, onOpen }: { items: PropertyInfo[]; all: PropertyInfo[]; onOpen(id: number): void }) {
  if (items.length === 0) return <p className="px-2 pb-2 text-base text-white/70">Nenhuma propriedade.</p>;
  return (
    <ul className="flex flex-col gap-1 px-1 pb-1">
      {groupProperties(items)
        .flatMap((g) => g.items)
        .map((info) => (
          <li key={info.id}>
            <button
              type="button"
              onClick={() => onOpen(info.id)}
              className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-2 rounded-lg bg-ink px-2 text-left text-base leading-tight"
              style={{ borderLeft: `0.5rem solid ${propertyColor(propertyAt(info.id))}` }}
            >
              <span>{propertyAt(info.id).name}</span>
              <span className="shrink-0 text-right text-white/70">
                {info.ownerId ? currentRentText(info, all) : money(propertyAt(info.id).price)}
              </span>
            </button>
          </li>
        ))}
    </ul>
  );
}

export function PlayersPanel(props: PanelProps & { onOpen(id: number): void }) {
  const { view, players, me, nameOf, send, locked, confirm, onOpen } = props;
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (id: string) => setOpen(open === id ? null : id);
  const owned = (id: string) => view.properties.filter((p) => p.ownerId === (id || null));
  const mine = view.seats.find((s) => s.playerId === me.id);

  return (
    <>
      <ul className="flex shrink-0 flex-col gap-1">
        {view.seats.map((seat) => {
          const player = players.find((p) => p.id === seat.playerId);
          const states = [
            seat.out === "bankrupt" && "faliu",
            seat.out === "quit" && "desistiu",
            !seat.out && seat.jailed && "preso",
            !seat.out && player && !player.connected && "sem conexão",
            seat.jailCards > 0 && `${seat.jailCards} Saída Livre`,
          ].filter(Boolean);
          return (
            <li key={seat.playerId} className={cn(seat.out && "opacity-60")} style={rowFrame()}>
              <button
                type="button"
                aria-expanded={open === seat.playerId}
                onClick={() => toggle(seat.playerId)}
                className="flex min-h-14 w-full touch-manipulation items-center gap-2 px-2 py-1 text-left"
              >
                {player && <InlineAvatar player={player} className="text-2xl" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xl leading-tight">{nameOf(seat.playerId)}</span>
                  <span className="block text-base leading-tight text-white/70">
                    {[`${seat.properties} prop.`, ...states].join(" · ")}
                  </span>
                </span>
                {seat.token !== null && <Token token={seat.token} color={player?.color} className="h-10" />}
                <span className="shrink-0 text-xl text-pop-yellow tabular-nums">{money(seat.cash)}</span>
              </button>
              {open === seat.playerId && <Owned items={owned(seat.playerId)} all={view.properties} onOpen={onOpen} />}
            </li>
          );
        })}
        <li style={rowFrame()}>
          <button
            type="button"
            aria-expanded={open === BANK}
            onClick={() => toggle(BANK)}
            className="flex min-h-12 w-full touch-manipulation items-center gap-2 px-2 text-left text-xl"
          >
            <Art src={ART.bank} className="size-9" />
            <span className="flex-1">Banco</span>
            <span className="text-base text-white/70">{owned(BANK).length} sem dono</span>
          </button>
          {open === BANK && <Owned items={owned(BANK)} all={view.properties} onOpen={onOpen} />}
        </li>
      </ul>
      {mine && !mine.out && view.phase !== "final" && (
        <Action
          tone="bad"
          locked={locked}
          className="mt-4"
          onClick={() =>
            confirm({
              title: "Desistir da partida?",
              text: "Seus bens voltam ao banco e você fica sem colocação e sem pontos. Não dá para voltar.",
              label: "Desistir",
              onConfirm: () => send({ type: "quit" }),
            })
          }
        >
          <Sign src={ICON.quit} /> Desistir da partida
        </Action>
      )}
    </>
  );
}
