"use client";

import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { TEMPLE_MIN, TEMPLE_POINTS_PER_COIN, dishInfo, souvenirInfo, MEAL_POINTS } from "./config";
import { abilityOf, bonus, purchase, toggleItem } from "./controller-logic";
import { Choice, Coins, PaperButton, Screen } from "./controller-ui";
import { DishIcon, SouvenirIcon, SpaceIcon } from "./look";
import { CATEGORY_NAMES, plural } from "./text";
import type { Decision, Input, SeatInfo } from "./types";

interface Props<K extends Decision["kind"]> {
  decision: Extract<Decision, { kind: K }>;
  me: SeatInfo;
  locked: boolean;
  send: (input: Input) => void;
}

function Market({ decision, me, locked, send }: Props<"market">) {
  const [selected, setSelected] = useState<string[]>([]);
  const ability = abilityOf(me.travelerId);
  const deal = purchase(me.itemIds, decision.itemIds, selected, ability);
  return (
    <Screen
      footer={
        <div className="shrink-0">
          <p className="mb-1 flex items-center justify-center gap-2 text-xl leading-tight" aria-live="polite">
            Total <Coins n={deal.cost} /> de <Coins n={me.coins} />
            {selected.length > 0 && <span>vale +{deal.points}</span>}
          </p>
          <PaperButton disabled={locked} quiet={selected.length === 0} onClick={() => send({ type: "buy", itemIds: selected })}>
            {selected.length === 0 ? "Seguir sem comprar" : `Comprar (${plural(deal.cost, "moeda", "moedas")})`}
          </PaperButton>
        </div>
      }
    >
      <h2 className="text-2xl leading-tight">Mercado: o que vai na mala?</h2>
      {decision.itemIds.map((id) => {
        const item = souvenirInfo(id);
        if (!item) return null;
        const on = selected.includes(id);
        const poor = !on && deal.cost + item.cost > me.coins;
        return (
          <Choice key={id} selected={on} disabled={poor} onClick={() => setSelected(toggleItem(selected, id, me.coins))}>
            <span className="flex items-center gap-2">
              <SouvenirIcon itemId={id} className="shrink-0 text-5xl" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-2xl leading-none">{item.name}</span>
                <span className="block text-lg opacity-75 leading-tight">{CATEGORY_NAMES[item.category]}</span>
                <span className="block text-lg leading-tight">{poor ? "Faltam moedas" : `+${plural(deal.values[id] ?? 0, "ponto", "pontos")}`}</span>
              </span>
              <span className="flex shrink-0 flex-col items-center gap-1">
                <Coins n={item.cost} className="text-2xl leading-tight" />
                <span className={cn("grid size-7 place-items-center rounded-lg border-2 border-current text-xl", !on && "text-transparent")}>
                  <Icon name="check" />
                </span>
              </span>
            </span>
          </Choice>
        );
      })}
    </Screen>
  );
}

function Temple({ decision, me, locked, send }: Props<"temple">) {
  const [coins, setCoins] = useState<number | null>(null);
  const gift = bonus(abilityOf(me.travelerId), "temple_gift");
  const amounts = Array.from({ length: Math.max(0, decision.max - TEMPLE_MIN + 1) }, (_, i) => TEMPLE_MIN + i);
  const points = (n: number) => (n + gift) * TEMPLE_POINTS_PER_COIN;
  return (
    <Screen
      footer={
        <PaperButton disabled={coins === null || locked} onClick={() => coins !== null && send({ type: "offer", coins })}>
          {coins === null ? "Escolha a oferenda" : `Oferecer ${plural(coins, "moeda", "moedas")}`}
        </PaperButton>
      }
    >
      <h2 className="flex items-center gap-2 text-2xl leading-tight">
        <SpaceIcon kind="temple" className="text-4xl" /> Santuário: quanto oferecer?
      </h2>
      {amounts.map((n) => (
        <Choice key={n} selected={coins === n} onClick={() => setCoins(n)} className="flex items-center justify-between gap-2 px-3 py-1">
          <Coins n={n} className="text-4xl" />
          <span className="text-2xl leading-tight">+{plural(points(n), "ponto", "pontos")}</span>
        </Choice>
      ))}
      <p className="text-lg opacity-80 leading-tight">
        {gift > 0 && `Sua habilidade soma ${plural(gift, "moeda", "moedas")} de graça. `}
        Quem mais oferecer ganha prêmio no fim.
      </p>
    </Screen>
  );
}

function Meal({ decision, me, locked, send }: Props<"meal">) {
  const [dishId, setDishId] = useState<string | null>(null);
  const points = MEAL_POINTS + bonus(abilityOf(me.travelerId), "meal_points");
  const chosen = decision.dishes.find((d) => d.dishId === dishId && !d.blocked);
  return (
    <Screen
      footer={
        <div className="flex shrink-0 flex-col gap-1.5">
          {chosen && (
            <PaperButton disabled={locked} onClick={() => send({ type: "eat", dishId: chosen.dishId })}>
              Comer {dishInfo(chosen.dishId)?.name}
            </PaperButton>
          )}
          <PaperButton quiet disabled={locked} onClick={() => send({ type: "eat", dishId: null })} className={chosen ? "min-h-11 text-xl" : undefined}>
            Seguir sem comer
          </PaperButton>
        </div>
      }
    >
      <h2 className="text-2xl leading-tight">Cada prato vale {points} pontos</h2>
      {decision.dishes.map((dish) => (
        <Choice key={dish.dishId} selected={dishId === dish.dishId} disabled={dish.blocked !== null} onClick={() => setDishId(dish.dishId)}>
          <span className="flex items-center gap-2">
            <DishIcon dishId={dish.dishId} className="shrink-0 text-4xl" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-2xl leading-none">{dishInfo(dish.dishId)?.name ?? "Prato"}</span>
              {dish.blocked && <span className="block text-lg leading-tight">{dish.blocked === "eaten" ? "Você já provou este" : "Moedas insuficientes"}</span>}
            </span>
            <Coins n={dish.cost} className="shrink-0 text-2xl leading-tight" />
          </span>
        </Choice>
      ))}
    </Screen>
  );
}

export function Decide({ decision, ...rest }: { decision: Decision; me: SeatInfo; locked: boolean; send: (input: Input) => void }) {
  if (decision.kind === "market") return <Market decision={decision} {...rest} />;
  if (decision.kind === "temple") return <Temple decision={decision} {...rest} />;
  return <Meal decision={decision} {...rest} />;
}
