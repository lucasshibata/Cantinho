"use client";

import { Icon } from "@party-games/ui";
import { EVENTS, PERKS, PERK_IDS, WATCH_NOISE } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action, Clock, SheetFrame } from "./controller-ui";
import { EventArt, PerkArt } from "./glyphs";

/** The bonus of the determination: the whole table waits for it. */
export function PerkSheet({ view, me, nameOf, send, locked, target }: PanelProps & { target: string }) {
  return (
    <SheetFrame title={target === me.id ? "Determinação: escolha um bônus" : `Determinação: o bônus de ${nameOf(target)}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-lg leading-tight">Vale até o fim da partida.</p>
        <Clock remainingMs={view.determination?.remainingMs ?? null} stepSeq={view.stepSeq} />
      </div>
      {PERK_IDS.map((perk) => (
        <Action key={perk} tone="main" locked={locked} onClick={() => send({ type: "perk", perk })}>
          <span className="flex items-center gap-2 text-2xl leading-none">
            <PerkArt id={perk} className="size-12" /> {PERKS[perk].name}
          </span>
          <span className="text-base leading-tight">{PERKS[perk].text}</span>
        </Action>
      ))}
    </SheetFrame>
  );
}

/** Asked to who has been here the longest. */
export function TakeoverSheet({ nameOf, send, locked, target }: PanelProps & { target: string }) {
  return (
    <SheetFrame title={`${nameOf(target)} está sem conexão`}>
      <p className="text-center text-xl leading-tight">
        Quer jogar também os turnos de {nameOf(target)}? Quando a pessoa voltar, ela retoma o lugar.
      </p>
      <Action
        tone="good"
        locked={locked}
        onClick={() => send({ type: "takeover", targetId: target, accept: true })}
      >
        Jogar por {nameOf(target)}
      </Action>
      <Action locked={locked} onClick={() => send({ type: "takeover", targetId: target, accept: false })}>
        Não
      </Action>
    </SheetFrame>
  );
}

/** What who died can still do, once per round. */
export function WatchPanel({ view, send, locked, explain, onNoise }: PanelProps & { onNoise(): void }) {
  const { watch } = view;
  if (!watch) return null;
  const common = { reason: watch.blocked, explain, locked };
  return (
    <section aria-label="Vigia" className="flex shrink-0 flex-col gap-1.5 p-0.5">
      {watch.peeked && (
        <div className="flex items-center gap-2 rounded-xl bg-indigo-700 px-2 py-1 text-lg leading-tight">
          <EventArt id={watch.peeked} className="size-12 rounded-lg bg-[#c5c8e6] p-0.5" />
          <p className="min-w-0 flex-1">
            Próximo evento: <span className="text-pop-yellow">{EVENTS[watch.peeked].name}</span>.{" "}
            {EVENTS[watch.peeked].text}
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1.5">
        <Action {...common} tone="main" onClick={onNoise}>
          <span>
            <Icon name="sound" /> Fazer {WATCH_NOISE} de barulho
          </span>
        </Action>
        <Action {...common} tone="main" onClick={() => send({ type: "peek" })}>
          <span>
            <Icon name="eye" /> Espiar o próximo evento
          </span>
        </Action>
      </div>
    </section>
  );
}
