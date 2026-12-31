"use client";

import { Icon, cn } from "@party-games/ui";
import { ItemCard } from "./cards";
import { CHARACTERS, EVENTS, ITEMS, DANGERS, isWeapon, PERKS, WATCH_NOISE, ZOMBIES } from "./constants";
import { AttackFlow } from "./controller-attack";
import { CardButton } from "./controller-hand";
import { SurvivorArt } from "./glyphs";
import {
  dangerGain,
  deliverText,
  isDirectUse,
  itemName,
  listNames,
  mySurvivor,
  nearestFirst,
  newAttack,
  plural,
  useVerb,
  whereText,
  type Sheet,
} from "./controller-logic";
import { layoutOf } from "./map";
import type { PanelProps } from "./controller-props";
import { Action, BIG_CARD, CardOverlay, Cost, SheetFrame } from "./controller-ui";
import { roundEventText } from "./host-logic";
import { DANGER_CLASS } from "./theme";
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

/** The card large, with what can be done with it beside it. */
function ItemSheet(props: Of<"item">) {
  const { view, me, sheet, setSheet, locked, explain } = props;
  const item = mySurvivor(view, me.id)?.items.find((i) => i.id === sheet.item);
  if (!item) return null;
  const overflow = view.pending?.type === "overflow";
  // With a choice pending, nothing else can be done.
  const actions = view.pending ? null : view.actions;
  const attack = actions?.attacks.find((a) => a.item === item.id);
  const use = actions?.uses.find((u) => u.item === item.id);
  const install = actions?.mission.find((m) => m.item === item.id);
  const run = sender(props);
  const close = () => setSheet(null);
  return (
    <CardOverlay
      label={ITEMS[item.kind].name}
      card={<ItemCard kind={item.kind} charges={item.charges} width={BIG_CARD} />}
    >
      {overflow && (
        <Action tone="bad" locked={locked} onClick={() => run({ type: "drop", item: item.id })}>
          <span>Deixar no chão</span>
        </Action>
      )}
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
            isDirectUse(item.kind)
              ? run({ type: "use", item: item.id })
              : setSheet({ kind: "use", item: item.id, place: null })
          }
        >
          <span>{useVerb(item.kind)}</span>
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
          <span>{install.what === "install" ? deliverText(item) : "Pegar"}</span>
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
      <Action onClick={close}>Fechar</Action>
    </CardOverlay>
  );
}

/** Leaving ends the match: it is always confirmed, and who stays behind is named. */
function DepartSheet(props: Props) {
  const { view, nameOf, locked, setSheet } = props;
  const depart = view.actions?.depart;
  if (!depart) return null;
  const run = sender(props);
  return (
    <SheetFrame title="Partir agora?" onClose={() => setSheet(null)}>
      <p className={cn("rounded-xl p-3 text-center text-xl leading-tight", depart.left.length > 0 ? "bg-rose-700" : "bg-ink")}>
        {depart.left.length > 0
          ? `Vai ficar para trás: ${listNames(depart.left.map(nameOf))}. Ainda dá tempo de reanimar.`
          : "Estão todos aqui. O ônibus sai e a missão termina."}
      </p>
      <Action tone={depart.left.length > 0 ? "bad" : "good"} locked={locked} onClick={() => run({ type: "depart" })}>
        <span>{depart.left.length > 0 ? "Partir mesmo assim" : "Partir"}</span>
        <Cost energy={depart.energy} noise={depart.noise} />
      </Action>
      <Action onClick={() => setSheet(null)}>Esperar</Action>
    </SheetFrame>
  );
}

/** Who died makes noise anywhere, to draw the zombies away. */
function WatchSheet(props: Props) {
  const { view, me, locked, setSheet } = props;
  const from = mySurvivor(view, me.id)?.place;
  if (!from) return null;
  const layout = layoutOf(view);
  const run = sender(props);
  return (
    <SheetFrame title={`${WATCH_NOISE} de barulho onde?`} onClose={() => setSheet(null)}>
      <p className="text-center text-base leading-tight text-white/70">
        A direção é a partir de onde você morreu.
      </p>
      <div className="grid grid-cols-2 gap-1.5 p-0.5 landscape:grid-cols-3">
        {nearestFirst(layout, from, layout.places, (place) => place).map((place) => {
          const zombies = view.zombies.filter((z) => z.place === place).length;
          return (
            <Action
              key={place}
              compact
              tone={zombies > 0 ? "bad" : "main"}
              locked={locked}
              className="min-h-11!"
              onClick={() => run({ type: "watch", place })}
            >
              <span>{whereText(layout, from, place)}</span>
              {zombies > 0 && <span className="text-sm">{plural(zombies, "zumbi", "zumbis")}</span>}
            </Action>
          );
        })}
      </div>
    </SheetFrame>
  );
}

/** The four dangers: where each one begins and what it gives. */
function LevelsSheet({ view, me, setSheet }: Props) {
  const mine = mySurvivor(view, me.id);
  if (!mine) return null;
  const { danger } = mine;
  return (
    <SheetFrame title={`Você está no nível ${mine.level}`} onClose={() => setSheet(null)}>
      <p className="text-lg leading-tight">
        Cada zumbi eliminado dá 1 nível; o Colosso, {ZOMBIES.colossus.levels}. As armadilhas também contam.
      </p>
      <ul className="grid gap-1.5 p-0.5 landscape:grid-cols-2">
        {DANGERS.map((d, i) => (
          <li
            key={d.name}
            aria-current={danger === i + 1 ? "step" : undefined}
            className={cn(
              "rounded-xl bg-ink-3 px-2 py-1.5 text-lg leading-tight",
              danger === i + 1 && "ring-2 ring-white",
            )}
          >
            <span className="flex items-center justify-between gap-2 text-base">
              <span className={cn("rounded-md px-2 py-0.5", DANGER_CLASS[i])}>{d.name}</span>
              <span className={cn("tabular-nums", danger === i + 1 && "text-pop-yellow")}>
                {danger === i + 1 ? (
                  "Você está aqui"
                ) : danger > i ? (
                  <Icon name="check" label="Alcançado" />
                ) : (
                  `Nível ${d.from}`
                )}
              </span>
            </span>
            <span className="mt-1 block">{dangerGain(i + 1)}</span>
          </li>
        ))}
      </ul>
      <p className="text-base leading-tight">
        A cor mais alta do grupo também deixa a horda mais forte.
      </p>
    </SheetFrame>
  );
}

/** The own ability, the bonus and the event of the round, to read again. */
function AbilitySheet({ view, me, setSheet }: Props) {
  const mine = mySurvivor(view, me.id);
  if (!mine) return null;
  const { name, job, ability } = CHARACTERS[mine.character];
  return (
    <SheetFrame title={`${name}, ${job}`} onClose={() => setSheet(null)}>
      <div className="flex items-center gap-3">
        <SurvivorArt id={mine.character} className="h-28 w-16" />
        <p className="min-w-0 flex-1 text-xl leading-tight">{ability}</p>
      </div>
      {mine.perk && (
        <p className="text-xl leading-tight">
          <span className="text-pop-yellow">{PERKS[mine.perk].name}: </span>
          {PERKS[mine.perk].text}
        </p>
      )}
      {view.event && (
        <p className="text-xl leading-tight">
          <span className="text-pop-yellow">Nesta rodada, {EVENTS[view.event.id].name}: </span>
          {roundEventText(view.event.id, view.event.place, view.entrances)}
        </p>
      )}
    </SheetFrame>
  );
}

/** Where the radio of Caíque makes noise. */
function DecoySheet(props: Props) {
  const { view, me, locked, setSheet } = props;
  const decoy = view.actions?.decoy;
  const from = mySurvivor(view, me.id)?.place;
  if (!decoy || !from) return null;
  const layout = layoutOf(view);
  const run = sender(props);
  return (
    <SheetFrame title="Rádio: barulho onde?" onClose={() => setSheet(null)}>
      <p>
        <Cost energy={decoy.energy} noise={decoy.noise} />
      </p>
      {/* Some twenty places: small buttons, the nearest first; the sheet scrolls. */}
      <div className="grid grid-cols-2 gap-1.5 p-0.5 landscape:grid-cols-3">
        {nearestFirst(layout, from, decoy.places, (place) => place).map((place) => (
          <Action
            key={place}
            compact
            tone="main"
            locked={locked}
            className="min-h-11!"
            onClick={() => run({ type: "decoy", place })}
          >
            {whereText(layout, from, place)}
          </Action>
        ))}
      </div>
    </SheetFrame>
  );
}

function UseSheet(props: Of<"use">) {
  const { view, me, nameOf, sheet, setSheet, locked } = props;
  const items = mySurvivor(view, me.id)?.items ?? [];
  const item = items.find((i) => i.id === sheet.item);
  const use = view.actions?.uses.find((u) => u.item === sheet.item);
  const from = mySurvivor(view, me.id)?.place;
  if (!item || !use || !from) return null;
  const layout = layoutOf(view);
  const run = sender(props);
  const close = () => setSheet(null);
  const chosen = use.places.find((p) => p.place === sheet.place);
  const throwAt = (place: (typeof use.places)[number]["place"]) =>
    run({ type: "use", item: item.id, place });

  if (chosen) {
    return (
      <SheetFrame title="Cuidado!" onClose={close}>
        <p className="rounded-xl bg-rose-700 p-3 text-center text-xl leading-tight">
          {whereText(layout, from, chosen.place)}: o {ITEMS[item.kind].name} também fere{" "}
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
      <p>
        <Cost energy={use.energy} noise={use.noise} />
      </p>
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
              {/* The card tells the uses left. */}
              {weapon && <ItemCard kind={weapon.kind} charges={weapon.charges} width="4rem" />}
            </Action>
          );
        })}
      {thrown &&
        nearestFirst(layout, from, use.places, (p) => p.place).map(({ place, atRisk }) => {
          const zombies = view.zombies.filter((z) => z.place === place).length;
          return (
            <Action
              key={place}
              tone={atRisk.length ? "bad" : "main"}
              locked={locked}
              onClick={() => (atRisk.length ? setSheet({ ...sheet, place }) : throwAt(place))}
            >
              <span>{whereText(layout, from, place)}</span>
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
        <div className="flex flex-wrap justify-center gap-2 p-1">
          {items.map((i) => (
            <CardButton
              key={i.id}
              item={i}
              width="4.5rem"
              onClick={() => setSheet({ ...sheet, item: i.id })}
            />
          ))}
        </div>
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
  if (sheet.kind === "ability") return <AbilitySheet {...props} />;
  if (sheet.kind === "levels") return <LevelsSheet {...props} />;
  if (sheet.kind === "decoy") return <DecoySheet {...props} />;
  if (sheet.kind === "depart") return <DepartSheet {...props} />;
  if (sheet.kind === "watch") return <WatchSheet {...props} />;
  if (sheet.kind === "use") return <UseSheet {...props} sheet={sheet} />;
  return <GiveSheet {...props} sheet={sheet} />;
}
