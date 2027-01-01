import { TEMPLE_MIN, TEMPLE_POINTS_PER_COIN, dishInfo, souvenirInfo } from "./config";
import { CoinIcon, DishIcon, INK, PointIcon, SPACE_COLORS, SouvenirIcon } from "./look";
import { CATEGORY_NAMES, plural } from "./text";
import type { Decision } from "./types";

export function Price({ coins, className }: { coins: number; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center gap-[0.15em] tabular-nums ${className ?? ""}`}>
      {coins}
      <CoinIcon />
    </span>
  );
}

const Row = ({ children, small }: { children: React.ReactNode; small?: boolean }) => (
  <li className={`flex items-center gap-[0.8em] rounded-[0.8em] px-[0.8em] ${small ? "py-[0.1em]" : "py-[0.35em]"}`} style={{ background: "#fbf6ea", border: `0.15em solid ${INK}` }}>
    {children}
  </li>
);

export function SouvenirRow({ id, small }: { id: string; small?: boolean }) {
  const item = souvenirInfo(id);
  if (!item) return null;
  return (
    <Row small={small}>
      <SouvenirIcon itemId={id} className={small ? "text-[3.2em]" : "text-[4em]"} />
      <span className="min-w-0 flex-1">
        <span className="block text-[2.2em] leading-none">{item.name}</span>
        <span className="block text-[1.6em] leading-tight">{CATEGORY_NAMES[item.category]}</span>
      </span>
      <Price coins={item.cost} className="text-[2.6em]" />
    </Row>
  );
}

function Temple({ max }: { max: number }) {
  if (max < TEMPLE_MIN) return <p className="text-[2.2em]">Sem moedas para oferecer.</p>;
  return (
    <>
      <p className="text-[2.2em] leading-tight">Quanto oferecer? Quem mais oferece ganha pontos no fim da viagem.</p>
      <ul className="flex gap-[1em]">
        {Array.from({ length: max - TEMPLE_MIN + 1 }, (_, i) => TEMPLE_MIN + i).map((coins) => (
          <li key={coins} className="flex flex-1 flex-col items-center gap-[0.3em] rounded-[1em] py-[1em]" style={{ background: "#fbf6ea", border: `0.2em solid ${SPACE_COLORS.temple}` }}>
            <Price coins={coins} className="text-[4em]" />
            <span className="flex items-center gap-[0.2em] text-[1.8em]">
              +{coins * TEMPLE_POINTS_PER_COIN} <PointIcon />
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

const BLOCKED = { no_coins: "sem moedas", eaten: "já provou" } as const;

/** What the player on turn is choosing from (public: the TV shows it too). */
export function Choices({ decision }: { decision: Decision }) {
  if (decision.kind === "temple") return <Temple max={decision.max} />;
  if (decision.kind === "market") {
    return (
      <ul className="flex flex-col gap-[0.8em]">
        {decision.itemIds.map((id) => (
          <SouvenirRow key={id} id={id} />
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-[0.7em]">
      {decision.dishes.map(({ dishId, cost, blocked }) => (
        <li key={dishId} className="flex items-center gap-[0.5em] rounded-[0.8em] p-[0.5em]" style={{ background: "#fbf6ea", border: `0.15em solid ${INK}`, opacity: blocked ? 0.45 : 1 }}>
          <DishIcon dishId={dishId} className="shrink-0 text-[4.6em]" />
          <span className="min-w-0">
            <span className="block text-[1.9em] leading-none">{dishInfo(dishId)?.name ?? dishId}</span>
            <span className="flex items-center gap-[0.4em] text-[1.8em] leading-tight">
              <Price coins={cost} />
              {blocked && <span>{BLOCKED[blocked]}</span>}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export const gainText = (value: number) => (value > 0 ? `+${value}` : String(value));
export const coinsLabel = (value: number) => plural(value, "moeda", "moedas");
