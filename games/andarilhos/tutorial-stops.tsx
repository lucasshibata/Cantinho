"use client";

import { Actor, CAST, CastFace, type CastId, type TutorialStageProps } from "@party-games/ui";
import {
  ACHIEVEMENT_POINTS,
  CATEGORIES,
  EXTRA_DISHES,
  FIRST_VIEW_POINTS,
  MEAL_POINTS,
  SET_POINTS,
  TEMPLE_RANK_POINTS,
  VIEW_PARTS,
  dishInfo,
  souvenirInfo,
  type ViewKind,
} from "./config";
import { AwardMedal, CoinIcon, DishIcon, INK, Painting, PointIcon, SPACE_COLORS, SouvenirIcon, SpaceIcon } from "./look";
import { CARD, Note, Paper } from "./tutorial-kit";
import { AWARD_TEXTS, CATEGORY_NAMES, SPACE_NAMES } from "./text";

/* Market, paintings, inn and the end of the journey. */

const card = { background: CARD, border: `0.3cqw solid ${INK}` };

const ON_SALE = ["tea-bowl", "dango", "indigo-scarf"];
const ANA_COINS = 5;
const slotX = (i: number) => 29 + i * 18.5;

export function MarketStage({ beat }: TutorialStageProps) {
  const bought = Math.min(beat, ON_SALE.length);
  const spent = ON_SALE.slice(0, bought).reduce((sum, id) => sum + (souvenirInfo(id)?.cost ?? 0), 0);
  const points = SET_POINTS.slice(0, bought).reduce<number>((sum, v) => sum + v, 0);
  return (
    <Paper>
      <Actor x={10} y={20}>
        <CastFace who="ana" size={9} showName className="text-[1.6em]" />
      </Actor>
      <Actor x={10} y={45} className="text-[2.6em]">
        <span className="flex items-center gap-[0.25em]">
          {ANA_COINS - spent} <CoinIcon />
        </span>
      </Actor>
      <Actor x={10} y={60} className="text-[2.6em]" show={bought > 0}>
        <span className="flex items-center gap-[0.25em]">
          {points} <PointIcon />
        </span>
      </Actor>
      {CATEGORIES.map((category, i) => (
        <Actor key={category} x={slotX(i)} y={74} opacity={i < bought ? 1 : 0.55}>
          <div className="flex w-[16.5cqw] flex-col items-center justify-end rounded-[1.2cqw] border-[0.3cqw] border-dashed pb-[0.8cqw]" style={{ borderColor: INK, height: "22cqw" }}>
            <span className="text-[1.4em] leading-none">{CATEGORY_NAMES[category]}</span>
            <span className="flex items-center gap-[0.2em] text-[2.2em] leading-none">
              +{SET_POINTS[i]} <PointIcon />
            </span>
          </div>
        </Actor>
      ))}
      {ON_SALE.map((id, i) => {
        const item = souvenirInfo(id);
        if (!item) return null;
        const mine = i < bought;
        return (
          <Actor key={id} x={mine ? slotX(i) : 32 + i * 23} y={mine ? 63 : 31} scale={mine ? 0.68 : 1} ms={700} z={10}>
            <div className="flex w-[19cqw] flex-col items-center gap-[0.4cqw] rounded-[1.2cqw] py-[1cqw]" style={card}>
              <SouvenirIcon itemId={id} className="text-[8cqw]" />
              <span className="whitespace-nowrap text-[1.5em] leading-none">{item.name}</span>
              <span className="flex items-center gap-[0.2em] text-[1.9em] leading-none">
                {item.cost} <CoinIcon />
              </span>
            </div>
          </Actor>
        );
      })}
      <Note x={57} y={7} show={beat === 0} tone="yellow">
        Compre quantas quiser
      </Note>
      <Note x={57} y={7} show={beat >= 1 && beat <= 3} tone="yellow">
        Categoria nova no conjunto vale mais
      </Note>
      <Note x={57} y={7} show={beat >= 4}>
        Categoria repetida começa outro conjunto
      </Note>
    </Paper>
  );
}

const sum = (parts: number) => (parts * (parts + 1)) / 2;
const OTHERS: readonly ViewKind[] = ["mountain", "sea"];

export function PaintingStage({ beat }: TutorialStageProps) {
  const parts = VIEW_PARTS.bamboo;
  const shown = Math.min(beat, parts);
  return (
    <Paper>
      <Actor x={beat >= 4 ? 35 : 50} y={43}>
        <div className="w-[62cqw]">
          <Painting view="bamboo" revealed={shown} className="w-full" />
        </div>
      </Actor>
      {Array.from({ length: parts }, (_, i) => (
        <Actor key={i} x={(beat >= 4 ? 35 : 50) + (i - 1) * (62 / parts)} y={74} show={i < shown} ease="pop" className="text-[2.4em]">
          <span className="flex items-center gap-[0.2em]">
            +{i + 1} <PointIcon />
          </span>
        </Actor>
      ))}
      {OTHERS.map((view, i) => (
        <Actor key={view} x={83} y={30 + i * 36} show={beat >= 4} delay={i * 150}>
          <div className="flex flex-col items-center gap-[0.6cqw]">
            <div className="w-[26cqw]">
              <Painting view={view} revealed={VIEW_PARTS[view]} className="w-full" />
            </div>
            <span className="whitespace-nowrap text-[1.6em] leading-none">{SPACE_NAMES[view]}</span>
            <span className="whitespace-nowrap text-[1.4em] leading-none">
              {VIEW_PARTS[view]} partes: {sum(VIEW_PARTS[view])} pontos
            </span>
          </div>
        </Actor>
      ))}
      <Note x={50} y={9} show={beat < 3} tone="yellow">
        Cada visita pinta mais uma parte
      </Note>
      <Note x={50} y={9} show={beat === 3}>
        {SPACE_NAMES.bamboo} completo: {sum(parts)} pontos
      </Note>
      <Note x={50} y={9} show={beat >= 4}>
        Paisagens maiores valem mais
      </Note>
      <Note x={beat >= 4 ? 35 : 50} y={90} show={beat >= 3} delay={300} tone="good">
        Quem completa primeiro ganha +{FIRST_VIEW_POINTS} no fim
      </Note>
    </Paper>
  );
}

const DINERS: readonly { who: CastId; dish: string }[] = [
  { who: "ana", dish: "sushi" },
  { who: "beto", dish: "soba" },
  { who: "caio", dish: "onigiri" },
];
const MENU = ["onigiri", "soba", "sushi", "tofu"].slice(0, DINERS.length + EXTRA_DISHES);
const ORDER = ["1º", "2º", "3º"];

export function InnStage({ beat }: TutorialStageProps) {
  const leaving = beat >= 4;
  return (
    <Paper>
      <Actor x={12} y={24}>
        <div className="flex flex-col items-center">
          <SpaceIcon kind="inn" className="text-[13cqw]" />
          <span className="text-[1.7em] leading-none">{SPACE_NAMES.inn}</span>
        </div>
      </Actor>
      {MENU.map((id, i) => {
        const dish = dishInfo(id);
        const taken = DINERS.findIndex((d) => d.dish === id);
        const gone = taken >= 0 && beat > taken;
        return (
          <Actor key={id} x={34 + i * 18} y={27} opacity={gone ? 0.2 : 1}>
            <div className="flex w-[16cqw] flex-col items-center gap-[0.3cqw] rounded-[1.2cqw] py-[0.8cqw]" style={card}>
              <DishIcon dishId={id} className="size-[8cqw]" />
              <span className="whitespace-nowrap text-[1.35em] leading-none">{dish?.name}</span>
              <span className="flex items-center gap-[0.2em] text-[1.6em] leading-none">
                {dish?.cost} <CoinIcon />
              </span>
            </div>
          </Actor>
        );
      })}
      {DINERS.map(({ who, dish }, i) => {
        const here = beat > i;
        const out = leaving && i === DINERS.length - 1;
        const x = 22 + i * 24;
        return (
          <div key={who}>
            <Actor x={out ? 90 : here ? x : -12} y={out ? 66 : 64} ms={800} z={10}>
              <CastFace who={who} size={8} showName className="text-[1.5em]" />
            </Actor>
            <Actor x={x} y={52} show={here} ease="pop" className="text-[1.6em]">
              <span className="whitespace-nowrap">{ORDER[i]} a chegar</span>
            </Actor>
            <Actor x={x} y={81} show={here} delay={400} ease="pop" className="text-[1.6em]">
              <span className="flex items-center gap-[0.25em] whitespace-nowrap">
                {dishInfo(dish)?.name}: +{MEAL_POINTS} <PointIcon />
              </span>
            </Actor>
          </div>
        );
      })}
      <Note x={50} y={92} show={beat === 0} tone="yellow">
        Ninguém passa direto: todo mundo para aqui
      </Note>
      <Note x={50} y={92} show={beat >= 1 && beat <= 3} tone="yellow">
        Quem chega primeiro escolhe primeiro
      </Note>
      <Note x={50} y={92} show={leaving}>
        Caio escolheu por último: sai primeiro
      </Note>
    </Paper>
  );
}

const FINALISTS: readonly { who: CastId; points: readonly number[] }[] = [
  // Running totals after each award of the scene.
  { who: "ana", points: [20, 20 + ACHIEVEMENT_POINTS, 20 + ACHIEVEMENT_POINTS, 20 + ACHIEVEMENT_POINTS + TEMPLE_RANK_POINTS[0]] },
  { who: "beto", points: [24, 24, 24, 24 + TEMPLE_RANK_POINTS[1]] },
  { who: "caio", points: [18, 18, 18 + ACHIEVEMENT_POINTS, 18 + ACHIEVEMENT_POINTS] },
];
const SHOWN_AWARDS = [
  { id: "meals", prize: `Ana +${ACHIEVEMENT_POINTS}` },
  { id: "souvenirs", prize: `Caio +${ACHIEVEMENT_POINTS}` },
  { id: "temple", prize: `Ana +${TEMPLE_RANK_POINTS[0]}, Beto +${TEMPLE_RANK_POINTS[1]}` },
] as const;

export function EndStage({ beat }: TutorialStageProps) {
  const step = Math.min(beat, SHOWN_AWARDS.length);
  const won = beat >= 4;
  return (
    <Paper>
      {SHOWN_AWARDS.map(({ id, prize }, i) => (
        <Actor key={id} x={19 + i * 31} y={22} show={beat > i} ease="pop">
          <div className="flex w-[28cqw] flex-col items-center justify-center gap-[0.5cqw] rounded-[1.2cqw] text-center" style={{ ...card, borderColor: SPACE_COLORS.inn, height: "22.5cqw" }}>
            <AwardMedal award={id} className="text-[4.8cqw]" />
            <span className="text-[2.1em] leading-none">{AWARD_TEXTS[id].title}</span>
            <span className="w-[25cqw] text-[1.35em] leading-none">{AWARD_TEXTS[id].detail}</span>
            <span className="text-[1.9em] leading-none" style={{ color: SPACE_COLORS.inn }}>
              {prize}
            </span>
          </div>
        </Actor>
      ))}
      {FINALISTS.map(({ who, points }, i) => {
        const first = won && who === "ana";
        return (
          <Actor key={who} x={25 + i * 25} y={65} scale={first ? 1.2 : 1} opacity={won && !first ? 0.5 : 1} ease="pop">
            <div className="flex flex-col items-center gap-[0.6cqw]">
              <CastFace who={who} size={9} showName className="text-[1.5em]" />
              <span className="flex items-center gap-[0.25em] text-[2.6em] leading-none" aria-label={CAST[who].name}>
                {points[step]} <PointIcon />
              </span>
            </div>
          </Actor>
        );
      })}
      <Note x={50} y={91} show={beat === 0} tone="yellow">
        Os prêmios saem um a um
      </Note>
      <Note x={50} y={91} show={beat >= 1 && !won}>
        Há também fontes, encontros e pinturas
      </Note>
      <Note x={50} y={91} show={won} tone="good">
        Ana tem mais pontos e vence
      </Note>
    </Paper>
  );
}
