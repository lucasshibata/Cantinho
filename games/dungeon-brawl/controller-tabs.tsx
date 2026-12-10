"use client";

import { BigButton, Icon, InlineAvatar, cn } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { CardChip } from "./card-view";
import { CardRow } from "./card-row";
import { CombatSummary } from "./controller-combat";
import { EquipmentDoll } from "./equipment-doll";
import { LevelBoard } from "./level-board";
import { LOG_ICON } from "./labels";
import type { Input, PlayerView } from "./types";

export function EquipTab({ view, send }: { view: PlayerView; send(input: Input): void }) {
  const me = view.players.find((p) => p.id === view.meId);
  if (!me) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2 text-base">
        {me.classCard ? <CardChip card={me.classCard} /> : <span className="text-white/70">Sem classe</span>}
        {me.raceCard ? <CardChip card={me.raceCard} /> : <span className="text-white/70">Sem raça</span>}
      </div>
      <EquipmentDoll equipped={me.equipped} />
      {me.equipped.length === 0 && <p className="p-2 text-center text-lg font-bold text-white/70">Nenhum item equipado.</p>}
      <ul className="flex flex-col gap-2">
        {me.equipped.map((card) => (
          <li key={card.id} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <CardRow card={card} />
            </div>
            {view.canManageItems && (
              <BigButton
                block={false}
                variant="secondary"
                className="min-h-14 px-3 py-2 text-base"
                aria-label={`Desequipar ${card.name}`}
                onClick={() => send({ type: "unequip", cardId: card.id })}
              >
                Desequipar
              </BigButton>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TableTab({ view, byId }: { view: PlayerView; byId: Map<string, PublicPlayer> }) {
  return (
    <div className="flex flex-col gap-3">
      <LevelBoard players={view.players} byId={byId} activeId={view.activeId} className="mx-auto w-full" />
      {view.combat && <CombatSummary view={view} combat={view.combat} />}
      <ul className="flex flex-col gap-2">
        {view.players.map((p) => {
          const human = byId.get(p.id);
          return (
            <li
              key={p.id}
              className={cn(
                "flex flex-col gap-1 rounded-2xl bg-white/10 p-3",
                p.id === view.activeId && "ring-4 ring-pop-yellow",
              )}
            >
              <div className="flex items-center gap-2 text-lg font-black">
                {human ? <InlineAvatar player={human} /> : <Icon name="bot" />}
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <span className="rounded-lg bg-pop-yellow px-2 text-xl text-slate-950">{p.level}</span>
              </div>
              <p className="text-base font-bold text-white/85">
                <Icon name="swords" /> {p.power} · <Icon name="cards" /> {p.handCount}
                {p.dead && (
                  <>
                    {" · "}
                    <Icon name="deadly" /> morto
                  </>
                )}
                {p.autopilot ? " · piloto automático" : ""}
              </p>
              <div className="flex flex-wrap gap-1 text-base">
                {p.classCard && <CardChip card={p.classCard} />}
                {p.raceCard && <CardChip card={p.raceCard} />}
                {p.equipped.map((c) => (
                  <CardChip key={c.id} card={c} />
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function LogTab({ view }: { view: PlayerView }) {
  return (
    <ol aria-label="Registro do jogo" className="flex flex-col gap-2">
      {[...view.log].reverse().map((entry) => (
        <li key={entry.id} className="flex gap-2 rounded-xl bg-white/10 p-2 text-base font-semibold">
          <Icon name={LOG_ICON[entry.kind]} className="mt-[0.2em]" />
          <span>{entry.text}</span>
        </li>
      ))}
    </ol>
  );
}
