"use client";

import { ITEMS, isWeapon } from "./constants";
import { AttackFlow } from "./controller-attack";
import {
  itemName,
  listNames,
  mySurvivor,
  newAttack,
  placeName,
  plural,
  type Sheet,
} from "./controller-logic";
import { atPlace } from "./host-logic";
import type { PanelProps } from "./controller-props";
import { Action, Cost, SheetFrame, WeaponFacts, chargesText } from "./controller-ui";
import { ItemGlyph } from "./glyphs";
import type { Input } from "./types";

interface Props<S extends Sheet = Sheet> extends PanelProps {
  sheet: S;
  setSheet(sheet: Sheet | null): void;
}

type Of<K extends Sheet["kind"]> = Props<Extract<Sheet, { kind: K }>>;

/** Sends and closes, unless the tap was ignored. */
const sender =
  ({ send, setSheet }: Props) =>
  (input: Input) => {
    if (send(input)) setSheet(null);
  };

/** What an item of the inventory is and what can be done with it. */
function ItemSheet(props: Of<"item">) {
  const { view, me, sheet, setSheet, locked, explain } = props;
  const item = mySurvivor(view, me.id)?.items.find((i) => i.id === sheet.item);
  if (!item) return null;
  const actions = view.actions;
  const attack = actions?.attacks.find((a) => a.item === item.id);
  const use = actions?.uses.find((u) => u.item === item.id);
  const install = actions?.mission.find((m) => m.item === item.id);
  const run = sender(props);
  const charges = chargesText(item);
  return (
    <SheetFrame title={ITEMS[item.kind].name} onClose={() => setSheet(null)}>
      <div className="flex items-center gap-3">
        <ItemGlyph kind={item.kind} className="size-14 shrink-0 text-4xl" />
        <div className="min-w-0 text-lg leading-tight">
          <p>{ITEMS[item.kind].text}</p>
          <WeaponFacts kind={item.kind} />
          {charges && <p className="text-pop-yellow">{charges}</p>}
        </div>
      </div>
      {isWeapon(item.kind) && attack && (
        <Action
          tone="bad"
          reason={attack.blocked}
          explain={explain}
          onClick={() => setSheet(newAttack(item.id))}
        >
          <span>Atacar com ela</span>
          <Cost energy={attack.energy} noise={attack.noise} />
        </Action>
      )}
      {use && (
        <Action
          tone="main"
          locked={locked}
          reason={use.blocked}
          explain={explain}
          onClick={() =>
            item.kind === "energy"
              ? run({ type: "use", item: item.id })
              : setSheet({ kind: "use", item: item.id, place: null })
          }
        >
          <span>Usar</span>
          <Cost energy={use.energy} noise={use.noise} />
        </Action>
      )}
      {install && (
        <Action
          tone="main"
          locked={locked}
          reason={install.blocked}
          explain={explain}
          onClick={() => run({ type: install.what, item: item.id })}
        >
          <span>{install.what === "install" ? "Instalar" : "Pegar"}</span>
          <Cost energy={install.energy} noise={install.noise} />
        </Action>
      )}
      {actions && (
        <>
          <Action
            reason={actions.give.blocked}
            explain={explain}
            onClick={() => setSheet({ kind: "give", item: item.id, toId: null })}
          >
            <span>Dar</span>
            <Cost energy={actions.give.energy} noise={actions.give.noise} />
          </Action>
          <Action locked={locked} onClick={() => run({ type: "drop", item: item.id })}>
            <span>Largar no chão</span>
            <span className="text-base">De graça</span>
          </Action>
        </>
      )}
    </SheetFrame>
  );
}

function UseSheet(props: Of<"use">) {
  const { view, me, nameOf, sheet, setSheet, locked } = props;
  const items = mySurvivor(view, me.id)?.items ?? [];
  const item = items.find((i) => i.id === sheet.item);
  const use = view.actions?.uses.find((u) => u.item === sheet.item);
  if (!item || !use) return null;
  const run = sender(props);
  const close = () => setSheet(null);
  const chosen = use.places.find((p) => p.place === sheet.place);
  const throwAt = (place: (typeof use.places)[number]["place"]) =>
    run({ type: "use", item: item.id, place });

  if (chosen) {
    return (
      <SheetFrame title="Cuidado!" onClose={close}>
        <p className="rounded-xl bg-rose-700 p-3 text-center text-xl leading-tight">
          O {ITEMS[item.kind].name} {atPlace(chosen.place)} também fere:{" "}
          {listNames(chosen.atRisk.map(nameOf))}.
        </p>
        <Action tone="bad" locked={locked} onClick={() => throwAt(chosen.place)}>
          Jogar mesmo assim
        </Action>
        <Action onClick={() => setSheet({ ...sheet, place: null })}>Voltar</Action>
      </SheetFrame>
    );
  }

  const targets = item.kind === "bandage" || item.kind === "medkit";
  const reload = item.kind === "ammo" || item.kind === "fuel";
  const thrown = item.kind === "molotov" || item.kind === "alarm";
  const empty = targets
    ? use.healTargets.length === 0
    : reload
      ? use.weapons.length === 0
      : thrown && use.places.length === 0;
  return (
    <SheetFrame title={`Usar ${ITEMS[item.kind].name}`} onClose={close}>
      <p className="text-lg leading-tight">{ITEMS[item.kind].text}</p>
      <Cost energy={use.energy} noise={use.noise} />
      {empty && <p className="text-center text-lg text-white/70">Não há em quem usar agora.</p>}
      {targets &&
        use.healTargets.map((id) => {
          const survivor = view.survivors.find((s) => s.playerId === id);
          return (
            <Action
              key={id}
              tone="good"
              locked={locked}
              onClick={() => run({ type: "use", item: item.id, targetId: id })}
            >
              <span>Curar {nameOf(id)}</span>
              {survivor && (
                <span className="text-base">
                  Vida {survivor.health} de {survivor.maxHealth}
                </span>
              )}
            </Action>
          );
        })}
      {reload &&
        use.weapons.map((id) => {
          const weapon = items.find((i) => i.id === id);
          return (
            <Action
              key={id}
              tone="good"
              locked={locked}
              onClick={() => run({ type: "use", item: item.id, weapon: id })}
            >
              <span>Recarregar {itemName(weapon)}</span>
              {weapon && <span className="text-base">{chargesText(weapon)}</span>}
            </Action>
          );
        })}
      {thrown &&
        use.places.map(({ place, atRisk }) => {
          const zombies = view.zombies.filter((z) => z.place === place).length;
          return (
            <Action
              key={place}
              tone={atRisk.length ? "bad" : "main"}
              locked={locked}
              onClick={() => (atRisk.length ? setSheet({ ...sheet, place }) : throwAt(place))}
            >
              <span>{placeName(place)}</span>
              <span className="text-base leading-tight">
                {plural(zombies, "zumbi", "zumbis")}
                {atRisk.length > 0 && ` · fere: ${listNames(atRisk.map(nameOf))}`}
              </span>
            </Action>
          );
        })}
    </SheetFrame>
  );
}

function GiveSheet(props: Of<"give">) {
  const { view, me, nameOf, sheet, setSheet, locked, explain } = props;
  const items = mySurvivor(view, me.id)?.items ?? [];
  const give = view.actions?.give;
  if (!give) return null;
  const close = () => setSheet(null);
  const run = sender(props);
  const item = items.find((i) => i.id === sheet.item);

  if (!item) {
    return (
      <SheetFrame title="Dar o quê?" onClose={close}>
        {items.map((i) => (
          <Action key={i.id} onClick={() => setSheet({ ...sheet, item: i.id })}>
            <span>
              <ItemGlyph kind={i.kind} className="mr-1 size-7" />
              {ITEMS[i.kind].name}
            </span>
          </Action>
        ))}
        {items.length === 0 && <p className="text-center text-lg">Você não tem itens.</p>}
      </SheetFrame>
    );
  }

  const to = give.to.find((p) => p.playerId === sheet.toId);
  if (!to) {
    return (
      <SheetFrame title={`${ITEMS[item.kind].name}: para quem?`} onClose={close}>
        {give.to.map((p) => (
          <Action
            key={p.playerId}
            tone="main"
            reason={p.blocked}
            explain={explain}
            onClick={() => setSheet({ ...sheet, toId: p.playerId })}
          >
            {nameOf(p.playerId)}
          </Action>
        ))}
        {give.to.length === 0 && <p className="text-center text-lg">Não há ninguém com você.</p>}
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title="Confirmar entrega" onClose={close}>
      <p className="text-center text-xl leading-tight">
        Dar {ITEMS[item.kind].name} para {nameOf(to.playerId)}
      </p>
      <Cost energy={give.energy} noise={give.noise} />
      <p className="text-center text-base leading-tight text-white/70">
        A pessoa precisa aceitar. Se recusar, a energia volta.
      </p>
      <Action
        tone="good"
        locked={locked}
        onClick={() => run({ type: "give", item: item.id, toId: to.playerId })}
      >
        Oferecer
      </Action>
      <Action onClick={() => setSheet({ kind: "give", item: null, toId: null })}>Trocar</Action>
    </SheetFrame>
  );
}

export function Sheets(props: Props) {
  const { sheet } = props;
  if (sheet.kind === "attack") return <AttackFlow {...props} sheet={sheet} />;
  if (sheet.kind === "item") return <ItemSheet {...props} sheet={sheet} />;
  if (sheet.kind === "use") return <UseSheet {...props} sheet={sheet} />;
  return <GiveSheet {...props} sheet={sheet} />;
}
