"use client";

import { cn } from "@party-games/ui";
import { useState } from "react";
import { frame } from "./art";
import { VIEWS, VIEW_PARTS, dishInfo, travelerInfo } from "./config";
import { collectionSets } from "./controller-logic";
import { Coins, Person, Points, CARD, type Players } from "./controller-ui";
import { CategoryIcon, DishIcon, INK, Painting, SouvenirIcon } from "./look";
import { CATEGORY_NAMES, SPACE_NAMES, plural } from "./text";
import type { SeatInfo } from "./types";

const TABS = { me: "Eu", bag: "Coleção", paintings: "Pinturas", others: "Grupo" } as const;
export type Tab = keyof typeof TABS;

const Box = ({ children }: { children: React.ReactNode }) => (
  <div className="shrink-0 rounded-2xl p-2" style={{ background: CARD }}>
    {children}
  </div>
);

function Me({ seat }: { seat: SeatInfo }) {
  const traveler = travelerInfo(seat.travelerId ?? "");
  const counters = [
    ["Fontes termais", seat.springs],
    ["Encontros", seat.encounters],
    ["Moedas oferecidas", seat.offered],
    ["Moedas em refeições", seat.mealSpent],
  ] as const;
  return (
    <>
      {traveler && (
        <Box>
          <p className="text-2xl leading-tight">
            {traveler.name}, {traveler.role}
          </p>
          <p className="text-xl leading-tight">{traveler.text}</p>
        </Box>
      )}
      <Box>
        <dl className="text-xl leading-tight">
          {counters.map(([label, n]) => (
            <div key={label} className="flex justify-between gap-2">
              <dt>{label}</dt>
              <dd className="tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      </Box>
      <Box>
        <p className="text-xl leading-tight">Pratos provados</p>
        {seat.dishIds.length === 0 && <p className="text-lg opacity-75 leading-tight">Nenhum ainda.</p>}
        <ul className="flex flex-wrap gap-x-3 text-lg leading-tight">
          {seat.dishIds.map((id) => (
            <li key={id} className="flex items-center gap-1">
              <DishIcon dishId={id} className="text-2xl leading-tight" />
              {dishInfo(id)?.name}
            </li>
          ))}
        </ul>
      </Box>
    </>
  );
}

function Bag({ seat }: { seat: SeatInfo }) {
  const sets = collectionSets(seat.itemIds);
  if (sets.length === 0) return <p className="text-xl leading-tight">Sua mala está vazia. Lembranças vêm dos mercados e de alguns encontros.</p>;
  return (
    <>
      <p className="text-lg leading-tight">Cada conjunto junta categorias diferentes: 1, 3, 5 e 7 pontos.</p>
      {sets.map((set, i) => (
        <Box key={i}>
          <p className="flex justify-between text-xl leading-tight">
            <span>Conjunto {i + 1}</span>
            <Points n={set.points} />
          </p>
          <ul className="grid grid-cols-4 gap-1">
            {set.slots.map(({ category, item }) => (
              <li key={category} className={cn("flex min-w-0 flex-col items-center rounded-xl border-2 px-0 py-1 text-center", !item && "border-dashed opacity-45")} style={{ borderColor: INK }}>
                {item ? <SouvenirIcon itemId={item.id} className="text-4xl" /> : <CategoryIcon category={category} className="text-4xl" />}
                <span className="w-full break-words text-[0.8rem] leading-none">{item?.name ?? CATEGORY_NAMES[category]}</span>
              </li>
            ))}
          </ul>
        </Box>
      ))}
    </>
  );
}

function Paintings({ seat }: { seat: SeatInfo }) {
  return (
    <>
      {VIEWS.map((view) => (
        <Box key={view}>
          <p className="flex justify-between text-xl leading-tight">
            <span>{SPACE_NAMES[view]}</span>
            <span>
              {seat.parts[view]} de {VIEW_PARTS[view]}
            </span>
          </p>
          <Painting view={view} revealed={seat.parts[view]} className="w-full rounded-lg" />
        </Box>
      ))}
    </>
  );
}

function Others({ seats, meId, players }: { seats: readonly SeatInfo[]; meId: string; players: Players }) {
  return (
    <>
      {seats
        .filter((s) => s.playerId !== meId)
        .map((s) => (
          <Box key={s.playerId}>
            <p className="flex items-center justify-between gap-2 text-2xl leading-tight">
              <Person players={players} id={s.playerId} />
              <span className="flex shrink-0 gap-3">
                <Coins n={s.coins} />
                <Points n={s.points} />
              </span>
            </p>
            <p className="text-lg opacity-80 leading-tight">
              {s.removed
                ? "Saiu da viagem"
                : `${VIEWS.map((v) => `${SPACE_NAMES[v]} ${s.parts[v]}/${VIEW_PARTS[v]}`).join(", ")}. ${plural(s.itemIds.length, "lembrança", "lembranças")}.`}
            </p>
          </Box>
        ))}
    </>
  );
}

export function Journey({ seats, meId, players, initial = "bag" }: { seats: readonly SeatInfo[]; meId: string; players: Players; initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  const seat = seats.find((s) => s.playerId === meId);
  if (!seat) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div role="tablist" className="grid shrink-0 grid-cols-4 gap-1">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className="min-h-11 touch-manipulation text-lg leading-none"
            style={{ ...frame(tab === key ? "indigo" : "cream", "12px"), color: tab === key ? "#fff" : INK }}
          >
            {TABS[key]}
          </button>
        ))}
      </div>
      <div key={tab} role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain">
        {tab === "me" && <Me seat={seat} />}
        {tab === "bag" && <Bag seat={seat} />}
        {tab === "paintings" && <Paintings seat={seat} />}
        {tab === "others" && <Others seats={seats} meId={meId} players={players} />}
      </div>
    </div>
  );
}
