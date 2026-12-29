"use client";

import { Icon } from "@party-games/ui";
import type { ReactNode } from "react";
import { findItem, itemName, mySurvivor, newAttack, type Sheet } from "./controller-logic";
import { MovePad } from "./controller-move";
import type { PanelProps } from "./controller-props";
import { Action, Cost, type Tone } from "./controller-ui";
import { ItemGlyph } from "./glyphs";
import { PLACES } from "./map";
import type { Input, Option } from "./types";

export interface ActionsPanelProps extends PanelProps {
  open(sheet: Sheet): void;
}

const DOOR_VERB = { open: "Abrir", close: "Fechar", reinforce: "Reforçar" } as const;

const DIRECT_USE = new Set(["energy"]);

function Choice({
  option,
  tone,
  noiseText,
  explain,
  locked,
  onClick,
  children,
}: Pick<PanelProps, "explain" | "locked"> & {
  option: Option;
  tone?: Tone;
  /** When the noise depends on a later choice. */
  noiseText?: string;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <Action tone={tone} reason={option.blocked} explain={explain} locked={locked} onClick={onClick}>
      <span>{children}</span>
      <Cost energy={option.energy} noise={noiseText ? undefined : option.noise} />
      {noiseText && <span className="text-base leading-tight">{noiseText}</span>}
    </Action>
  );
}

/** Everything that can be done where the player is. */
export function ActionsPanel({
  view,
  me,
  nameOf,
  send,
  locked,
  explain,
  open,
}: ActionsPanelProps) {
  const actions = view.actions;
  if (!actions) return null;
  const mine = mySurvivor(view, me.id);
  const common = { explain, locked };
  const act = (input: Input) => () => void send(input);
  const attack = actions.attacks.find((a) => a.blocked === null) ?? actions.attacks[0];
  // The arrows open doors. Reinforcing is always greyed without planks: left out to keep the list short.
  const hasPlanks = mine?.items.some((i) => i.kind === "planks") ?? false;
  const doors = actions.doors.filter((d) => d.what === "close" || (d.what === "reinforce" && hasPlanks));

  return (
    <div className="flex flex-col gap-2 p-1">
      {mine && <MovePad actions={actions} place={mine.place} {...common} send={send} />}
      <Action
        tone="bad"
        reason={attack ? attack.blocked : "Você não tem arma."}
        explain={explain}
        onClick={() => open(newAttack())}
      >
        <span>
          <Icon name="swords" /> Atacar
        </span>
        {attack && (
          <span className="text-base leading-tight">Energia e barulho dependem da arma</span>
        )}
      </Action>
      {actions.revives.map((revive) => (
        <Choice
          key={revive.targetId}
          {...common}
          tone="good"
          option={revive}
          onClick={act({ type: "revive", targetId: revive.targetId })}
        >
          <Icon name="heart" /> Reanimar {nameOf(revive.targetId)}
        </Choice>
      ))}
      {actions.mission.map((m) => (
        <Choice
          key={`${m.what}-${m.item}`}
          {...common}
          tone="main"
          option={m}
          onClick={act({ type: m.what, item: m.item })}
        >
          <Icon name="target" /> {m.what === "take" ? "Pegar" : "Instalar"}{" "}
          {itemName(findItem(view, me.id, m.item))}
        </Choice>
      ))}
      <Choice {...common} tone="main" option={actions.search} onClick={act({ type: "search" })}>
        <Icon name="eye" /> Vasculhar
      </Choice>
      {doors.map((door) => (
        <Choice
          key={`${door.what}-${door.door}`}
          {...common}
          option={door}
          onClick={act({ type: door.what, door: door.door })}
        >
          <Icon name="door" /> {DOOR_VERB[door.what]} porta: {PLACES[door.to].name}
        </Choice>
      ))}
      {actions.pickups.map((pickup) => (
        <Choice
          key={pickup.item}
          {...common}
          option={pickup}
          onClick={act({ type: "pickup", item: pickup.item })}
        >
          <Icon name="hand" /> Pegar {itemName(findItem(view, me.id, pickup.item))}
        </Choice>
      ))}
      {actions.uses.map((use) => {
        const item = mine?.items.find((i) => i.id === use.item);
        const direct = item !== undefined && DIRECT_USE.has(item.kind);
        return (
          <Choice
            key={use.item}
            {...common}
            option={use}
            onClick={
              direct
                ? act({ type: "use", item: use.item })
                : () => open({ kind: "use", item: use.item, place: null })
            }
          >
            {item && <ItemGlyph kind={item.kind} className="mr-1 size-7" />}
            Usar {itemName(item)}
          </Choice>
        );
      })}
      <Choice
        {...common}
        option={actions.give}
        onClick={() => open({ kind: "give", item: null, toId: null })}
      >
        <Icon name="handshake" /> Dar item
      </Choice>
      <Choice {...common} option={actions.shout} onClick={act({ type: "shout" })}>
        <Icon name="bell" /> Chamar atenção
      </Choice>
    </div>
  );
}
