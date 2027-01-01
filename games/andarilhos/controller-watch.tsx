"use client";

import { PATH, type SpaceKind } from "./config";
import { Journey } from "./controller-journey";
import { outcomeLines } from "./controller-outcome";
import { nameIn, CARD, type Players } from "./controller-ui";
import { SpaceScene } from "./look";
import { placeName } from "./text";
import type { Outcome, PlayerView } from "./types";

const kindAt = (position: number): SpaceKind => PATH[position]?.kind ?? "village";

function StatusCard({ kind, title, lines }: { kind: SpaceKind; title: string; lines: string[] }) {
  return (
    <section aria-live="polite" className="flex max-h-[55%] shrink-0 flex-col gap-1 overflow-y-auto rounded-2xl p-2" style={{ background: CARD }}>
      <div className="flex items-center gap-2">
        <SpaceScene kind={kind} className="h-12 w-[4.5rem] shrink-0 rounded-lg" />
        <h2 className="min-w-0 text-2xl leading-none">{title}</h2>
      </div>
      {lines.map((line) => (
        <p key={line} className="text-lg leading-tight">
          {line}
        </p>
      ))}
    </section>
  );
}

const DECIDING = { market: "nas compras", temple: "fazendo uma oferenda", meal: "escolhendo o prato" } as const;

/** What is happening while I only watch, with my journey below. */
export function Watch({ view, meId, players, last }: { view: PlayerView; meId: string; players: Players; last: Outcome | null }) {
  const nameOf = nameIn(players);
  const turn = view.seats.find((s) => s.playerId === view.turnId);
  const mine = view.turnId === meId;
  const who = mine ? "Você" : nameOf(view.turnId ?? "");
  const position = turn?.position ?? 0;
  const told = (outcome: Outcome) => (
    <StatusCard
      kind={outcome.kind}
      title={placeName(outcome.position)}
      lines={outcomeLines(outcome, outcome.playerId === meId, nameOf(outcome.playerId))}
    />
  );

  let card = null;
  if (view.phase === "show" && view.outcome) card = told(view.outcome);
  else if (view.phase === "walk" && view.walk) {
    const to = view.walk.to;
    const walker = view.walk.playerId === meId ? "Você está" : `${nameOf(view.walk.playerId)} está`;
    card = <StatusCard kind={kindAt(to)} title={`${walker} a caminho`} lines={[`Destino: ${placeName(to)}`]} />;
  } else if (view.phase === "decide" && view.decision) {
    card = <StatusCard kind={kindAt(position)} title={`${who} está ${DECIDING[view.decision.kind]}`} lines={[]} />;
  } else if (last) card = told(last);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {view.absentId && view.absentId !== meId && <p className="shrink-0 text-xl leading-tight">Esperando {nameOf(view.absentId)} voltar.</p>}
      {card}
      <Journey seats={view.seats} meId={meId} players={players} />
    </div>
  );
}
