"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { FIST_ID, ITEMS, WEAPONS, isWeapon } from "./constants";
import {
  chanceText,
  itemName,
  listNames,
  mySurvivor,
  nearestFirst,
  plural,
  resultLines,
  whereText,
  zombieGroups,
  zombieText,
  type AttackEntry,
  type AttackSheet,
  type Sheet,
} from "./controller-logic";
import { MISSIONS, type PlaceId } from "./map";
import type { PanelProps } from "./controller-props";
import { Action, Cost, SheetFrame } from "./controller-ui";
import { ItemGlyph, ZombieGlyph } from "./glyphs";
import type { Item } from "./types";

interface Props extends PanelProps {
  sheet: AttackSheet;
  setSheet(sheet: Sheet | null): void;
}

/** A line of the summary that opens its step again. */
function Picked({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-12 w-full touch-manipulation items-center gap-2 rounded-xl bg-ink px-3 py-1 text-left text-lg leading-tight"
    >
      <span className="shrink-0 text-white/60">{label}</span>
      <span className="min-w-0 flex-1 text-right">{children}</span>
    </button>
  );
}

const FIST: Item = { id: FIST_ID, kind: "fist", charges: null };

/** Weapon, place, first target, confirm. Single choices are filled in by `reconcile`. */
export function AttackFlow({ view, me, nameOf, send, locked, explain, sheet, setSheet }: Props) {
  const close = () => setSheet(null);
  const items = [...(mySurvivor(view, me.id)?.items ?? []), FIST];
  const attacks = view.actions?.attacks ?? [];
  const weapon = items.find((i) => i.id === sheet.item);
  const { layout } = MISSIONS[view.mission];
  const from = mySurvivor(view, me.id)?.place;
  const where = (place: PlaceId) => (from ? whereText(layout, from, place) : "");
  const attack = attacks.find((a) => a.item === sheet.item);

  if (!attack || !weapon) {
    return (
      <SheetFrame title="Atacar com o quê?" onClose={close}>
        {attacks.map((a) => {
          const item = items.find((i) => i.id === a.item);
          return (
            <Action
              key={a.item}
              reason={a.blocked}
              explain={explain}
              onClick={() => setSheet({ ...sheet, item: a.item })}
            >
              <span>
                {item && <ItemGlyph kind={item.kind} className="mr-1 size-7" />}
                {itemName(item)}
              </span>
              <span className="text-base leading-tight">{chanceText(a.hits)}</span>
              <Cost energy={a.energy} noise={a.noise} />
            </Action>
          );
        })}
      </SheetFrame>
    );
  }

  const target = attack.targets.find((t) => t.place === sheet.place);
  if (!target) {
    return (
      <SheetFrame title={`${itemName(weapon)}: onde?`} onClose={close}>
        {(from ? nearestFirst(layout, from, attack.targets, (t) => t.place) : attack.targets).map(
          (t) => (
            <Action
              key={t.place}
              tone="main"
              onClick={() => setSheet({ ...sheet, place: t.place })}
            >
              <span>{where(t.place)}</span>
              <span className="text-base leading-tight">
                {plural(t.zombies.length, "zumbi", "zumbis")}
                {t.atRisk.length > 0 && ` · aliados em risco: ${listNames(t.atRisk.map(nameOf))}`}
              </span>
            </Action>
          ),
        )}
      </SheetFrame>
    );
  }

  const groups = zombieGroups(target.zombies);
  const group = groups.find((g) => g.key === sheet.target);
  if (!group) {
    return (
      <SheetFrame title="Qual alvo primeiro?" onClose={close}>
        <p className="text-base leading-tight text-white/75">
          Os acertos que sobrarem passam para os outros.
        </p>
        {groups.map((g) => (
          <Action key={g.key} tone="bad" onClick={() => setSheet({ ...sheet, target: g.key })}>
            <span className="flex items-center gap-2">
              <ZombieGlyph kind={g.kind} className="size-8" />
              {zombieText(g)}
              {g.ids.length > 1 && ` (${g.ids.length})`}
            </span>
          </Action>
        ))}
      </SheetFrame>
    );
  }

  const risk = target.atRisk.join();
  const warning = risk !== "" && sheet.warned === risk;
  const range = isWeapon(weapon.kind) ? WEAPONS[weapon.kind].range : 0;
  const shoot = () => {
    const first = group.ids[0];
    if (
      first !== undefined &&
      send({ type: "attack", item: attack.item, place: target.place, target: first })
    )
      close();
  };

  if (warning) {
    return (
      <SheetFrame title="Cuidado: fogo amigo!" onClose={close}>
        <p className="rounded-xl bg-rose-700 p-3 text-center text-xl leading-tight">
          Cada 1 nos dados fere um destes aliados: {listNames(target.atRisk.map(nameOf))}.
        </p>
        <Action tone="bad" locked={locked} onClick={shoot}>
          Atirar mesmo assim
        </Action>
        <Action onClick={() => setSheet({ ...sheet, warned: null })}>Voltar</Action>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title={range > 0 ? "Confirmar disparo" : "Confirmar ataque"} onClose={close}>
      <Picked
        label="Arma"
        onClick={() => setSheet({ ...sheet, item: null, place: null, target: null })}
      >
        {ITEMS[weapon.kind].name}
      </Picked>
      <Picked label="Local" onClick={() => setSheet({ ...sheet, place: null, target: null })}>
        {where(target.place)}
      </Picked>
      <Picked label="Alvo" onClick={() => setSheet({ ...sheet, target: null })}>
        {zombieText(group)}
      </Picked>
      <Action
        tone="bad"
        locked={locked}
        onClick={risk === "" ? shoot : () => setSheet({ ...sheet, warned: risk })}
      >
        <span className="text-2xl">Atacar</span>
      </Action>
      <div className="rounded-xl bg-ink-3 p-2 text-center leading-tight">
        <p className="text-2xl">
          <Icon name="dice" /> {chanceText(attack.hits)} em cada dado
        </p>
        <Cost energy={attack.energy} noise={attack.noise} />
      </div>
      {risk !== "" && (
        <p className="text-center text-lg leading-tight text-rose-300">
          <Icon name="warning" /> Aliados em risco: {listNames(target.atRisk.map(nameOf))}
        </p>
      )}
    </SheetFrame>
  );
}

export function AttackResult({
  entry,
  nameOf,
  where,
  onClose,
}: Pick<PanelProps, "nameOf"> & { entry: AttackEntry; where: string; onClose(): void }) {
  return (
    <SheetFrame
      title={entry.type === "attacked" ? ITEMS[entry.weapon].name : ITEMS.molotov.name}
      onClose={onClose}
    >
      {entry.type === "attacked" && (
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Dados">
          {entry.dice.map((die, i) => (
            <li
              key={i}
              aria-label={`${die}${die >= entry.hits ? ", acerto" : ""}`}
              className={cn(
                "flex size-12 items-center justify-center rounded-xl text-3xl ring-2",
                die >= entry.hits
                  ? "bg-emerald-700 ring-pop-lime"
                  : "bg-ink-3 text-white/60 ring-white/20",
              )}
            >
              {die}
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite" className="text-center text-xl leading-tight">
        <p className="text-base text-white/70">{where}</p>
        {resultLines(entry, nameOf).map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <Action tone="main" onClick={onClose} className="landscape:col-span-2">
        Ok
      </Action>
    </SheetFrame>
  );
}
