"use client";

import { Icon } from "@party-games/ui";
import type { ReactNode } from "react";
import {
  doorText,
  findItem,
  deliverText,
  itemName,
  mySurvivor,
  newAttack,
  type Sheet,
} from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Action, Cost, type Tone } from "./controller-ui";
import { BusGlyph, ItemGlyph } from "./glyphs";
import { isSearchable, isStreet, layoutOf, sideOf } from "./map";
import type { Input, Option } from "./types";

export interface ActionsPanelProps extends PanelProps {
  open(sheet: Sheet): void;
}

const DOOR_VERB = { open: "Abrir", close: "Fechar", reinforce: "Reforçar" } as const;

const DIRECT_USE = new Set(["energy"]);

function Choice({
  option,
  tone,
  explain,
  locked,
  onClick,
  children,
}: Pick<PanelProps, "explain" | "locked"> & {
  option: Option;
  tone?: Tone;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <Action
      compact
      tone={tone}
      reason={option.blocked}
      explain={explain}
      locked={locked}
      onClick={onClick}
    >
      <span>{children}</span>
      <Cost short energy={option.energy} noise={option.noise} />
    </Action>
  );
}

interface Entry {
  key: string;
  blocked: string | null;
  node: ReactNode;
}

/** Everything that can be done where the player is: what can be done now comes first. */
export function ActionsPanel({ view, me, nameOf, send, locked, explain, open }: ActionsPanelProps) {
  const actions = view.actions;
  if (!actions) return null;
  const mine = mySurvivor(view, me.id);
  const common = { explain, locked };
  const layout = layoutOf(view);
  // A street without a car has nothing to search.
  const canSearch = mine !== undefined && isSearchable(layout, mine.place);
  const act = (input: Input) => () => void send(input);
  const attack = actions.attacks.find((a) => a.blocked === null) ?? actions.attacks[0];
  const attackBlocked = attack ? attack.blocked : "Você não tem arma.";
  // The arrows open doors. Reinforcing is always greyed without planks: left out to keep the list short.
  const hasPlanks = mine?.items.some((i) => i.kind === "planks") ?? false;
  const doors = actions.doors.filter(
    (d) => d.what === "close" || (d.what === "reinforce" && hasPlanks),
  );

  const entry = (
    key: string,
    option: Option,
    onClick: () => void,
    children: ReactNode,
    tone?: Tone,
  ): Entry => ({
    key,
    blocked: option.blocked,
    node: (
      <Choice key={key} {...common} tone={tone} option={option} onClick={onClick}>
        {children}
      </Choice>
    ),
  });

  const entries: Entry[] = [
    {
      key: "attack",
      blocked: attackBlocked,
      node: (
        <Action
          key="attack"
          compact
          tone="bad"
          reason={attackBlocked}
          explain={explain}
          onClick={() => open(newAttack())}
        >
          <span>
            <Icon name="swords" /> Atacar
          </span>
        </Action>
      ),
    },
    ...actions.revives.map((revive) =>
      entry(
        `revive-${revive.targetId}`,
        revive,
        act({ type: "revive", targetId: revive.targetId }),
        <>
          <Icon name="heart" /> Reanimar {nameOf(revive.targetId)}
        </>,
        "good",
      ),
    ),
    ...actions.mission.map((m) =>
      entry(
        `${m.what}-${m.item}`,
        m,
        act({ type: m.what, item: m.item }),
        <>
          <Icon name="target" /> {m.what === "take" ? "Pegar" : deliverText(findItem(view, me.id, m.item))}{" "}
          {itemName(findItem(view, me.id, m.item))}
        </>,
        "main",
      ),
    ),
    ...(actions.research
      ? [
          entry(
            "research",
            actions.research,
            act({ type: "research" }),
            <>
              <Icon name="flask" /> Pesquisar
            </>,
            "main",
          ),
        ]
      : []),
    ...(actions.depart
      ? [
          entry(
            "depart",
            actions.depart,
            () => open({ kind: "depart" }),
            <>
              <BusGlyph className="mr-1 size-6" /> Partir
            </>,
            "good",
          ),
        ]
      : []),
    ...(canSearch
      ? [
          entry(
            "search",
            actions.search,
            act({ type: "search" }),
            <>
              <Icon name="eye" /> Vasculhar{isStreet(mine.place) && " carro"}
            </>,
            "main",
          ),
        ]
      : []),
    ...doors.map((door) =>
      entry(
        `${door.what}-${door.door}`,
        door,
        act({ type: door.what, door: door.door }),
        <>
          <Icon name="door" /> {DOOR_VERB[door.what]}{" "}
          {mine ? doorText(sideOf(layout, mine.place, door.to)) : "porta"}
        </>,
      ),
    ),
    ...actions.pickups.map((pickup) =>
      entry(
        `pickup-${pickup.item}`,
        pickup,
        act({ type: "pickup", item: pickup.item }),
        <>
          <Icon name="hand" /> Pegar {itemName(findItem(view, me.id, pickup.item))}
        </>,
      ),
    ),
    ...actions.uses.map((use) => {
      const item = mine?.items.find((i) => i.id === use.item);
      const direct = item !== undefined && DIRECT_USE.has(item.kind);
      return entry(
        `use-${use.item}`,
        use,
        direct
          ? act({ type: "use", item: use.item })
          : () => open({ kind: "use", item: use.item, place: null }),
        <>
          {item && <ItemGlyph kind={item.kind} className="mr-1 size-6" />}
          Usar {itemName(item)}
        </>,
      );
    }),
    entry(
      "give",
      actions.give,
      () => open({ kind: "give", item: null, toId: null }),
      <>
        <Icon name="handshake" /> Dar item
      </>,
    ),
    ...(actions.decoy
      ? [
          entry(
            "decoy",
            actions.decoy,
            () => open({ kind: "decoy" }),
            <>
              <Icon name="signal" /> Rádio
            </>,
            "main",
          ),
        ]
      : []),
    entry(
      "shout",
      actions.shout,
      act({ type: "shout" }),
      <>
        <Icon name="bell" /> Gritar
      </>,
    ),
  ];
  // Stable: the order within each group stays.
  entries.sort((a, b) => Number(a.blocked !== null) - Number(b.blocked !== null));

  return (
    <div className="grid grid-cols-2 gap-1.5 p-0.5 min-[900px]:grid-cols-3">
      {entries.map((e) => e.node)}
    </div>
  );
}
