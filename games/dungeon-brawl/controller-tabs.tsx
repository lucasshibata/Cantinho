"use client";

import { useState } from "react";
import { BigButton, Icon } from "@party-games/ui";
import { CardRow } from "./card-row";
import { EquipmentDoll } from "./equipment-doll";
import { LOG_ICON } from "./labels";
import { CardSheet, CardSheetNote } from "./sheet";
import type { Card, Input, PlayerView } from "./types";

/** Opened card of the Equip tab: the full card plus what can be done with it now. */
function EquippedSheet({
  card,
  view,
  send,
  onSell,
  onClose,
}: {
  card: Card;
  view: PlayerView;
  send(input: Input): void;
  onSell(cardId: string): void;
  onClose(): void;
}) {
  const isItem = card.kind === "item";
  const canUnequip = isItem && view.canManageItems;
  const canSell = isItem && view.canSell;
  return (
    <CardSheet card={card} onClose={onClose}>
      {!canUnequip && !canSell && <CardSheetNote>{isItem ? "Este item está equipado." : "Vale enquanto estiver com você."}</CardSheetNote>}
      {canUnequip && (
        <BigButton
          variant="secondary" className="px-3 py-3"
          aria-label={`Desequipar ${card.name}`}
          onClick={() => {
            send({ type: "unequip", cardId: card.id });
            onClose();
          }}
        >
          Desequipar
        </BigButton>
      )}
      {canSell && (
        <BigButton
          variant="secondary" className="px-3 py-3"
          aria-label={`Vender ${card.name}`}
          onClick={() => {
            onSell(card.id);
            onClose();
          }}
        >
          Vender
        </BigButton>
      )}
    </CardSheet>
  );
}

export function EquipTab({ view, send, onSell }: { view: PlayerView; send(input: Input): void; onSell(cardId: string): void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const me = view.players.find((p) => p.id === view.meId);
  if (!me) return null;
  const traits = [me.classCard, me.raceCard].filter((c): c is Card => c !== null);
  const open = [...traits, ...me.equipped].find((c) => c.id === openId) ?? null;
  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Classe e raça" className="flex flex-col gap-2">
        {traits.length === 0 && <p className="text-base font-bold text-white/85">Sem classe e sem raça.</p>}
        {traits.map((card) => (
          <CardRow
            key={card.id}
            card={card}
            onClick={() => setOpenId(card.id)}
            trailing="›"
            ariaLabel={`${card.name}. Toque para ver o que faz`}
          />
        ))}
        {traits.length === 1 && (
          <p className="text-base font-bold text-white/80">{me.classCard ? "Sem raça." : "Sem classe."}</p>
        )}
      </section>
      <EquipmentDoll equipped={me.equipped} />
      {me.equipped.length === 0 && <p className="p-2 text-center text-lg font-bold text-white/85">Nenhum item equipado.</p>}
      <ul className="flex flex-col gap-2">
        {me.equipped.map((card) => (
          <li key={card.id}>
            <CardRow
              card={card}
              onClick={() => setOpenId(card.id)}
              trailing="›"
              ariaLabel={`${card.name}. Toque para ver a carta`}
            />
          </li>
        ))}
      </ul>
      {open && <EquippedSheet card={open} view={view} send={send} onSell={onSell} onClose={() => setOpenId(null)} />}
    </div>
  );
}

export function LogTab({ view }: { view: PlayerView }) {
  return (
    <ol aria-label="Registro do jogo" className="flex flex-col gap-2">
      {[...view.log].reverse().map((entry) => (
        <li key={entry.id} className="flex gap-2 rounded-xl bg-ink-2/85 p-2 text-base font-semibold">
          <Icon name={LOG_ICON[entry.kind]} className="mt-[0.2em]" />
          <span>{entry.text}</span>
        </li>
      ))}
    </ol>
  );
}
