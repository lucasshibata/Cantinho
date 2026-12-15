"use client";

import { useState } from "react";
import { BigButton } from "@party-games/ui";
import { CardView } from "./card-view";
import { CardRow } from "./card-row";
import { ACTION_LABEL } from "./labels";
import { Sheet } from "./sheet";
import type { CardAction, HandCard, Input, PlayTarget, PlayerView } from "./types";

type Pending = { action: CardAction } | null;

export interface HandSheetProps {
  entry: HandCard;
  view: PlayerView;
  send(input: Input): void;
  onClose(): void;
  onSell(cardId: string): void;
}

function ChoiceList({ options, onPick }: { options: Choice[]; onPick(choice: Choice): void }) {
  return (
    <div className="flex flex-col gap-3">
      {options.map((option) => (
        <BigButton
          key={option.label}
          variant="secondary"
          aria-label={option.label}
          onClick={() => onPick(option)}
        >
          {option.label}
        </BigButton>
      ))}
    </div>
  );
}

/** A choice in the sheet: a target for the card, or (wandering card) which monster of the hand to send. */
type Choice = { label: string; target?: PlayTarget; cardId?: string };

function targetOptions(
  action: CardAction,
  view: PlayerView,
  card: HandCard["card"],
): { title: string; options: Choice[] } | null {
  const combat = view.combat;
  if (action === "wandering") {
    // The wandering card asks which monster to send; the monster card itself needs no choice.
    if (card.kind !== "wandering") return null;
    return {
      title: "Qual monstro entra na briga?",
      options: view.hand
        .filter((h) => h.card.kind === "monster")
        .map((h) => ({
          label: `${h.card.name}${h.card.kind === "monster" ? ` (nível ${h.card.level})` : ""}`,
          cardId: h.card.id,
        })),
    };
  }
  if (action === "curse") {
    return {
      title: "Quem vai ser amaldiçoado?",
      options: view.players.filter((p) => view.curseTargets.includes(p.id)).map((p) => ({
        label: `${p.name}${p.isBot ? " (bot)" : ""} · nível ${p.level}`,
        target: { kind: "player", playerId: p.id } as PlayTarget,
      })),
    };
  }
  if (action === "use_potion" && combat) {
    return {
      title: "Em quem usar a poção?",
      options: [
        { label: "Meu lado", target: { kind: "player", playerId: combat.fighterId } },
        { label: "Lado do monstro", target: { kind: "monster", index: 0 } },
      ],
    };
  }
  if (action === "modifier" && combat && combat.monsters.length > 1) {
    return {
      title: "Qual monstro?",
      options: combat.monsters.map((m, index) => ({
        label: `${m.card.name} (poder ${m.power})`,
        target: { kind: "monster", index } as PlayTarget,
      })),
    };
  }
  return null;
}

/** Bottom sheet with what can be done with one hand card. */
export function HandSheet({ entry, view, send, onClose, onSell }: HandSheetProps) {
  const [pending, setPending] = useState<Pending>(null);
  const { card } = entry;

  const finish = (input: Input) => {
    send(input);
    onClose();
  };

  const run = (action: CardAction, choice?: Choice) => {
    const target = choice?.target;
    switch (action) {
      case "equip":
        return finish({ type: "equip", cardId: card.id });
      case "fight":
        return finish({ type: "look_for_trouble", cardId: card.id });
      case "sell":
        onSell(card.id);
        return onClose();
      case "wandering":
        // Always sent with the MONSTER id (the engine finds the wandering card in the hand).
        return finish({ type: "play_card", cardId: choice?.cardId ?? card.id });
      default:
        return finish(
          target
            ? { type: "play_card", cardId: card.id, target }
            : { type: "play_card", cardId: card.id },
        );
    }
  };

  const choose = (action: CardAction) => {
    if (targetOptions(action, view, card)) setPending({ action });
    else run(action);
  };

  const picking = pending ? targetOptions(pending.action, view, card) : null;
  return (
    <Sheet title={picking ? picking.title : card.name} onClose={onClose}>
      {picking && pending ? (
        <>
          <ChoiceList options={picking.options} onPick={(choice) => run(pending.action, choice)} />
          <BigButton variant="ghost" onClick={() => setPending(null)} aria-label="Voltar">
            Voltar
          </BigButton>
        </>
      ) : (
        <>
          <div className="flex justify-center">
            <CardView card={card} size="xl" />
          </div>
          {entry.actions.length === 0 ? (
            <p className="text-center text-lg font-bold text-white/80">Nada a fazer com esta carta agora.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {entry.actions.map((action) => (
                <BigButton key={action} aria-label={ACTION_LABEL[action]} onClick={() => choose(action)}>
                  {ACTION_LABEL[action]}
                </BigButton>
              ))}
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

export function HandTab({ view, send, onSell }: { view: PlayerView; send(input: Input): void; onSell(cardId: string): void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = view.hand.find((h) => h.card.id === openId) ?? null;
  if (view.hand.length === 0) {
    return <p className="p-6 text-center text-lg font-bold text-white/85">Sua mão está vazia.</p>;
  }
  // Cards usable right now first (stable order inside each group).
  const usable = view.hand.filter((h) => h.actions.length > 0);
  const idle = view.hand.filter((h) => h.actions.length === 0);
  return (
    <>
      <ul className="flex flex-col gap-2">
        {[...usable, ...idle].map((entry) => {
          const canUse = entry.actions.length > 0;
          return (
            <li key={entry.card.id}>
              <CardRow
                card={entry.card}
                onClick={() => setOpenId(entry.card.id)}
                highlight={canUse}
                dimmed={!canUse}
                trailing={canUse ? "›" : undefined}
                ariaLabel={`${entry.card.name}. ${canUse ? "Dá para usar agora" : "Sem uso agora; toque para ler"}`}
              />
            </li>
          );
        })}
      </ul>
      {open && <HandSheet entry={open} view={view} send={send} onSell={onSell} onClose={() => setOpenId(null)} />}
    </>
  );
}
