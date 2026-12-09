"use client";

import { useState } from "react";
import { BigButton, Icon, cn } from "@party-games/ui";
import { dieFace } from "./anim";
import { Sheet } from "./sheet";
import { monsterTreasures, signed, totalTreasures } from "./labels";
import type { CombatView, Input, PlayerView } from "./types";

export function nameOf(view: PlayerView, id: string | null): string {
  return view.players.find((p) => p.id === id)?.name ?? "?";
}

/** Sheet to pick a helper and how many treasures to offer. */
export function HelpSheet({ view, send, onClose }: { view: PlayerView; send(input: Input): void; onClose(): void }) {
  const combat = view.combat;
  const max = combat ? totalTreasures(combat.monsters) : 0;
  const [share, setShare] = useState(Math.min(1, max));
  const helpers = view.players.filter((p) => p.id !== view.meId && !p.dead);
  return (
    <Sheet title="Pedir ajuda" onClose={onClose}>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 p-3">
        <span className="text-lg font-bold">Tesouros para o ajudante</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Menos um tesouro"
            disabled={share <= 0}
            onClick={() => setShare((s) => Math.max(0, s - 1))}
            className="min-h-12 min-w-12 rounded-xl bg-white/20 text-3xl font-black disabled:opacity-40"
          >
            −
          </button>
          <output aria-live="polite" className="w-12 text-center text-3xl font-black">
            {share}
          </output>
          <button
            type="button"
            aria-label="Mais um tesouro"
            disabled={share >= max}
            onClick={() => setShare((s) => Math.min(max, s + 1))}
            className="min-h-12 min-w-12 rounded-xl bg-white/20 text-3xl font-black disabled:opacity-40"
          >
            +
          </button>
        </span>
      </div>
      <p className="text-base text-white/80">Total em jogo: {max} {max === 1 ? "tesouro" : "tesouros"}. Escolha quem convidar:</p>
      <div className="flex flex-col gap-2">
        {helpers.map((p) => (
          <BigButton
            key={p.id}
            variant="secondary"
            aria-label={`Pedir ajuda a ${p.name}`}
            onClick={() => {
              send({ type: "ask_help", helperId: p.id, share });
              onClose();
            }}
          >
            {p.isBot && <Icon name="bot" />} {p.name} · nível {p.level} · <Icon name="swords" /> {p.power}
          </BigButton>
        ))}
      </div>
    </Sheet>
  );
}

/** Modal shown to the player who was asked to help. */
export function HelpRequestModal({ view, send }: { view: PlayerView; send(input: Input): void }) {
  const request = view.helpRequest;
  if (!request) return null;
  return (
    <Sheet title="Pedido de ajuda!" alert>
      <p className="text-xl font-bold">
        {nameOf(view, request.fighterId)} quer sua ajuda e oferece {request.share}{" "}
        {request.share === 1 ? "tesouro" : "tesouros"}.
      </p>
      <BigButton aria-label="Aceitar ajudar" onClick={() => send({ type: "answer_help", accept: true })}>
        Aceitar <Icon name="handshake" />
      </BigButton>
      <BigButton variant="danger" aria-label="Recusar ajudar" onClick={() => send({ type: "answer_help", accept: false })}>
        Recusar
      </BigButton>
    </Sheet>
  );
}

/** Compact summary of the ongoing combat (phone). */
export function CombatSummary({ view, combat }: { view: PlayerView; combat: CombatView }) {
  return (
    <section aria-label="Combate" className="flex flex-col gap-2 rounded-2xl bg-white/10 p-3">
      <div className="flex items-center justify-between text-lg font-black">
        <span>
          Heróis <Icon name="swords" /> {combat.playerPower}
        </span>
        <span className={cn("rounded-full px-3 py-1 text-base", combat.winning ? "bg-emerald-300 text-emerald-950" : "bg-red-300 text-red-950")}>
          {combat.winning ? "Ganhando" : "Perdendo"}
        </span>
        <span>Monstros <Icon name="monster" /> {combat.monsterPower}</span>
      </div>
      <p className="text-base font-bold text-white/85">
        {nameOf(view, combat.fighterId)}
        {combat.helperId ? ` + ${nameOf(view, combat.helperId)}` : ""}
        {combat.help && combat.help.status === "pending" ? ` (convidou ${nameOf(view, combat.help.helperId)})` : ""}
      </p>
      <ul className="flex flex-col gap-1">
        {combat.monsters.map(({ card, modifiers, power }) => (
          <li key={card.id} className="rounded-xl bg-red-900/70 px-3 py-2 text-base font-bold">
            <Icon name="monster" /> {card.name} · poder {power}
            {card.kind === "monster" && (
              <>
                {" · "}
                <Icon name="chest" /> {monsterTreasures(card, modifiers)}
              </>
            )}
            {modifiers.length > 0 && (
              <span className="block text-amber-200">
                {modifiers.map((m) => `${m.name}${m.kind === "modifier" ? ` ${signed(m.value)}` : ""}`).join(", ")}
              </span>
            )}
          </li>
        ))}
      </ul>
      {combat.fleeRolls.length > 0 && (
        <p className="text-base font-bold">
          Fugas:{" "}
          {combat.fleeRolls.map((r, i) => (
            <span key={i}>
              {i > 0 && " · "}
              {nameOf(view, r.playerId)} {dieFace(r.die)} {r.die} <Icon name={r.success ? "check" : "close"} />
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
