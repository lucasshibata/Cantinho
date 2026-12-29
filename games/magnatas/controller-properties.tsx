"use client";

import { Icon, cn } from "@party-games/ui";
import { ICON, propertyArt, rowFrame } from "./art";
import { propertyAt } from "./board";
import {
  currentRentText,
  groupProperties,
  MANAGE_LABEL,
  manageActions,
  manageAmount,
} from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { Art, Sign } from "./look";
import { levelText, money } from "./text";
import { propertyColor } from "./theme";
import type { ManageAction, PropertyInfo } from "./types";

const ACTION_ICON: Readonly<Record<ManageAction, string>> = {
  build: ICON.build,
  sell: ICON.sell,
  mortgage: ICON.mortgage,
  redeem: ICON.redeem,
};

type RowProps = PanelProps & {
  info: PropertyInfo;
  only?: readonly ManageAction[];
  onOpen?: (id: number) => void;
};

function PropertyRow({ view, info, only, onOpen, send, locked, explain, confirm }: RowProps) {
  const property = propertyAt(info.id);
  const actions = manageActions(info).filter((a) => !only || only.includes(a));

  const run = (action: ManageAction) => {
    const amount = money(Math.abs(manageAmount(action, info.id)));
    if (action === "build") return send({ type: "build", property: info.id, level: info.level });
    if (action === "redeem") return send({ type: "redeem", property: info.id });
    if (action === "sell")
      return confirm({
        title: "Vender construção?",
        text: `${property.name}: o banco paga ${amount}, metade do que custou.`,
        label: `Vender por ${amount}`,
        onConfirm: () => send({ type: "sell", property: info.id, level: info.level }),
      });
    confirm({
      title: "Hipotecar?",
      text: `${property.name}: você recebe ${amount} e ela deixa de cobrar aluguel até você quitar.`,
      label: `Receber ${amount}`,
      onConfirm: () => send({ type: "mortgage", property: info.id }),
    });
  };

  return (
    <li className="shrink-0 p-1" style={{ ...rowFrame(), boxShadow: `inset 0.5rem 0 0 ${propertyColor(property)}`, paddingLeft: "0.9rem" }}>
      <button
        type="button"
        onClick={() => onOpen?.(info.id)}
        className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-2 text-left leading-tight"
      >
        <Art src={propertyArt(property)} className="size-12" />
        <span className="min-w-0 flex-1">
          <span className="block text-xl leading-tight">{property.name}</span>
          <span className={cn("block text-base leading-tight", info.mortgaged ? "text-rose-300" : "text-white/80")}>
            {property.kind === "lot" && `${levelText(info.level)} · `}
            {currentRentText(info, view.properties)}
          </span>
        </span>
        {onOpen && <Icon name="question" className="text-2xl" />}
      </button>
      {actions.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {actions.map((action) => {
            const amount = manageAmount(action, info.id);
            const blocked = view.blocked[info.id];
            const reason = blocked ? blocked[action] : "Não dá para fazer isso agora.";
            return (
              <Action
                key={action}
                size="cell"
                reason={reason}
                locked={locked}
                explain={explain}
                onClick={() => run(action)}
              >
                <span className="flex items-center gap-1">
                  <Sign src={ACTION_ICON[action]} /> {MANAGE_LABEL[action]}
                </span>
                <span className="text-pop-yellow">
                  {amount < 0 ? money(-amount) : `+${money(amount)}`}
                </span>
              </Action>
            );
          })}
        </div>
      )}
    </li>
  );
}

/** My properties with their management buttons. `only` keeps some of them (debts). */
export function PropertyList(props: PanelProps & { only?: readonly ManageAction[]; onOpen?: (id: number) => void }) {
  const mine = props.view.properties.filter((p) => p.ownerId === props.me.id);
  if (mine.length === 0) return <p className="py-4 text-center text-lg text-white/80">Você não tem propriedades.</p>;
  return (
    <>
      {groupProperties(mine).map((group) => (
        <section key={group.name} className="shrink-0">
          <h3 className="px-1 text-base text-white/70">{group.name}</h3>
          <ul className="flex flex-col gap-1">
            {group.items.map((info) => (
              <PropertyRow key={info.id} {...props} info={info} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
