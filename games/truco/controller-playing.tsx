"use client";

import { useCallback, useEffect, useState } from "react";
import { RAISE_LABEL, VARIANT_RULES } from "./constants";
import { Actions } from "./controller-actions";
import { Hand, PartnerHands } from "./controller-hand";
import { useCountdown, usePeek, useSendOnce } from "./controller-hooks";
import { Header, StatusBar, Table } from "./controller-info";
import { actionPanel, handResultText, inputKey, teamLabel } from "./controller-logic";
import type { Input, PlayerView } from "./types";

function statusText(view: PlayerView): string {
  const nameOf = (id: string | null) => view.seats.find((s) => s.playerId === id)?.name ?? "alguém";
  const special = VARIANT_RULES[view.options.variant].specialLabel;
  if (view.phase === "trick_end") {
    const trick = view.tricks[view.tricks.length - 1];
    if (!trick || trick.winnerTeam === null) return "Vaza empatada!";
    return `${nameOf(trick.winnerId)} levou a vaza (${teamLabel(trick.winnerTeam, view.myTeam)})`;
  }
  if (view.phase === "decision") {
    if (view.canAnswer) return `${special}: vai jogar ou correr?`;
    if (view.canSuggest) return `${special}: ${nameOf(view.actingId)} decide`;
    return `${special}: esperando ${nameOf(view.actingId)}`;
  }
  if (view.pending) {
    const call = RAISE_LABEL[view.pending.raise];
    if (view.canAnswer) return `${nameOf(view.pending.byId)} gritou ${call}`;
    return `${call} Esperando ${nameOf(view.pending.responderId)}`;
  }
  if (view.canPlay) return "Sua vez!";
  return view.actingId ? `Vez de ${nameOf(view.actingId)}` : "Segura aí…";
}

export function Playing({
  view,
  sendInput,
  onHelp,
  onTaunt,
}: {
  view: PlayerView;
  sendInput: (input: Input) => void;
  onHelp: () => void;
  onTaunt: () => void;
}) {
  const key = inputKey(view);
  const send = useSendOnce(sendInput, key);
  const [peeking, setPeeking] = usePeek();
  const [picked, setPicked] = useState<{ key: string; slot: number } | null>(null);
  const [faceDownOn, setFaceDownOn] = useState(false);
  const [sent, setSent] = useState<{ key: string; slot: number } | null>(null);
  const selected = picked?.key === key ? picked.slot : null;
  const sentSlot = sent?.key === key ? sent.slot : null;
  const faceDown = faceDownOn && view.canPlayFaceDown;
  const absentLeft = useCountdown(view.absent?.inMs ?? null, view);

  // The server did not take it: the card comes back.
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(null), 1000);
    return () => clearTimeout(id);
  }, [sent]);

  const select = useCallback((slot: number | null) => setPicked(slot === null ? null : { key, slot }), [key]);
  const play = (slot: number) => {
    if (!view.canPlay || !send({ type: "play", slot, ...(faceDown && { faceDown: true }) })) return;
    setSent({ key, slot });
    setPicked(null);
    setFaceDownOn(false);
  };

  const panel = actionPanel(view);
  const result = view.phase === "hand_end" ? handResultText(view) : null;
  const blind = view.handSlots.some((s) => s.card === null);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <Header view={view} onHelp={onHelp} onTaunt={view.tauntWaitMs === null ? undefined : onTaunt} />
      {view.paused ? (
        <p className="rounded-2xl bg-rose-700 px-3 py-1 text-center text-2xl leading-tight" role="status">
          Mesa pausada: a TV caiu
        </p>
      ) : result ? (
        <div className="shrink-0 rounded-2xl bg-pop-yellow px-3 py-1 text-center text-ink" role="status">
          <p className="text-3xl leading-tight">{result.title}</p>
          <p className="text-lg leading-tight">{result.detail}</p>
        </div>
      ) : (
        <StatusBar view={view} text={statusText(view)} mine={panel === "turn" ? view.canPlay : panel === "answer" || panel === "decide"} />
      )}
      {view.absent && (
        <p className="truncate text-center text-base leading-tight">
          {view.absent.name} caiu. A mesa segue em {Math.ceil((absentLeft ?? 0) / 1000)}s
        </p>
      )}
      {view.phase === "decision" && view.partnerHands?.length ? (
        <PartnerHands view={view} peeking={peeking} onPeek={setPeeking} />
      ) : (
        <Table view={view} />
      )}
      {view.spectator ? (
        <p className="grid flex-1 place-items-center text-center text-2xl">Você está assistindo. Olho na TV!</p>
      ) : (
        <>
          {blind && (
            <p className="rounded-xl bg-rose-700 px-2 text-center text-lg leading-tight">
              11 a 11: ninguém vê carta, nem você.
            </p>
          )}
          <Hand
            slots={view.handSlots}
            canPlay={view.canPlay && !view.paused}
            faceDown={faceDown}
            peeking={peeking}
            onPeek={setPeeking}
            selected={selected}
            onSelect={select}
            onPlay={play}
            sentSlot={sentSlot}
          />
          {(view.phase === "playing" || view.phase === "decision") && !view.paused && (
            <Actions view={view} send={send} selected={selected} faceDown={faceDown} onFaceDown={setFaceDownOn} onPlay={play} />
          )}
        </>
      )}
    </div>
  );
}
