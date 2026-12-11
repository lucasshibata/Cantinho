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

function ChoiceList({ options, onPick }: { options: { label: string; target: PlayTarget }[]; onPick(target: PlayTarget): void }) {
  return (
    <div className="flex flex-col gap-3">
      {options.map((option) => (
        <BigButton
          key={option.label}
          variant="secondary"
          aria-label={option.label}
          onClick={() => onPick(option.target)}
        >
          {option.label}
        </BigButton>
      ))}
    </div>
  );
}

function targetOptions(action: CardAction, view: PlayerView): { title: string; options: { label: string; target: PlayTarget }[] } | null {
  const combat = view.combat;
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
  if ((action === "modifier" || action === "wandering") && combat && combat.monsters.length > 1) {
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

  const run = (action: CardAction, target?: PlayTarget) => {
    switch (action) {
      case "equip":
        return finish({ type: "equip", cardId: card.id });
      case "fight":
        return finish({ type: "look_for_trouble", cardId: card.id });
      case "sell":
        onSell(card.id);
        return onClose();
      default:
        return finish(
          target
            ? { type: "play_card", cardId: card.id, target }
            : { type: "play_card", cardId: card.id },
        );
    }
  };

  const choose = (action: CardAction) => {
    if (targetOptions(action, view)) setPending({ action });
    else run(action);
  };

  const picking = pending ? targetOptions(pending.action, view) : null;
  return (
    <Sheet title={picking ? picking.title : card.name} onClose={onClose}>
      {picking && pending ? (
        <>
          <ChoiceList options={picking.options} onPick={(target) => run(pending.action, target)} />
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
  return (
    <>
      <ul className="flex flex-col gap-2">
        {view.hand.map((entry) => (
          <li key={entry.card.id}>
            <CardRow
              card={entry.card}
              onClick={() => setOpenId(entry.card.id)}
              trailing={entry.actions.length > 0 ? "›" : undefined}
              ariaLabel={`${entry.card.name}. ${entry.actions.length > 0 ? "Toque para ver as ações" : "Sem ações agora"}`}
            />
          </li>
        ))}
      </ul>
      {open && <HandSheet entry={open} view={view} send={send} onSell={onSell} onClose={() => setOpenId(null)} />}
    </>
  );
}
