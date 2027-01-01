import { frame } from "./art";
import { VIEW_PARTS, dishInfo, encounterInfo, travelerInfo } from "./config";
import { SouvenirRow, coinsLabel, gainText } from "./host-card-parts";
import { headline } from "./host-logic";
import { CoinIcon, DishIcon, EncounterPortrait, INK, PAPER, Painting, PointIcon, SPACE_COLORS, TravelerPortrait } from "./look";
import { SPACE_NAMES } from "./text";
import type { Outcome, SeatInfo } from "./types";

/** The painting with the new panel outlined. */
function Revealed({ part, parts }: { part: NonNullable<Outcome["part"]>; parts: number }) {
  const total = VIEW_PARTS[part.view];
  return (
    <div className="relative">
      <Painting view={part.view} revealed={parts} className="block w-full" />
      <div
        className="absolute inset-y-0 animate-pop-in border-[0.5em]"
        style={{ left: `${((part.part - 1) / total) * 100}%`, width: `${100 / total}%`, borderColor: "#ffd93b", outline: `0.15em solid ${INK}` }}
      />
    </div>
  );
}

function Gain({ value, children }: { value: number; children: React.ReactNode }) {
  if (value === 0) return null;
  return (
    <span className="flex animate-pop-in items-center gap-[0.2em] rounded-full px-[0.6em]" style={{ background: value > 0 ? INK : SPACE_COLORS.inn, color: PAPER }}>
      {gainText(value)}
      {children}
    </span>
  );
}

const Badge = ({ color, children }: { color: string; children: React.ReactNode }) => (
  <span className="flex items-center gap-[0.4em] rounded-full px-[0.8em] py-[0.15em] text-[1.9em]" style={{ background: color, color: PAPER }}>
    {children}
  </span>
);

/** What happened at the stop. */
export function OutcomeDetails({ outcome, seat }: { outcome: Outcome; seat: SeatInfo | undefined }) {
  const encounter = encounterInfo(outcome.encounterId ?? "");
  const traveler = travelerInfo(seat?.travelerId ?? "");
  const dish = dishInfo(outcome.dishId ?? "");
  return (
    <div className="flex min-h-0 flex-col justify-center gap-[0.8em]">
      <p className="text-balance text-[3.2em] leading-none">{headline(outcome)}</p>
      {encounter && (
        <div className="flex items-center gap-[1.2em]">
          <EncounterPortrait encounterId={encounter.id} className="size-[13em] shrink-0 animate-pop-in" />
          <p className="text-balance text-[2.2em] leading-tight">{encounter.line}</p>
        </div>
      )}
      {dish && <DishIcon dishId={dish.id} className="self-center text-[11em]" />}
      {outcome.itemIds.length > 0 && (
        <ul className="flex flex-col gap-[0.5em]">
          {outcome.itemIds.map((id) => (
            <SouvenirRow key={id} id={id} small />
          ))}
        </ul>
      )}
      {outcome.part && <Revealed part={outcome.part} parts={seat?.parts[outcome.part.view] ?? outcome.part.part} />}
      {outcome.kind === "temple" && outcome.offered > 0 && <p className="text-[2em]">Total oferecido na viagem: {coinsLabel(seat?.offered ?? outcome.offered)}.</p>}
      <div className="flex flex-wrap items-center gap-[0.8em] empty:hidden">
        <p className="contents text-[3em]">
          <Gain value={outcome.coins}>
            <CoinIcon />
          </Gain>
          <Gain value={outcome.points}>
            <PointIcon />
          </Gain>
        </p>
        {outcome.ability && traveler && (
          <Badge color={SPACE_COLORS.temple}>
            <TravelerPortrait travelerId={traveler.id} className="size-[1.8em]" />
            Habilidade de {traveler.name}
          </Badge>
        )}
        {outcome.firstToFinish && outcome.part && (
          <span className="px-[1.2em] py-[0.5em] text-[1.9em] leading-none" style={{ ...frame("yellow", "0.9em"), color: INK }}>
            Primeira pintura completa: {SPACE_NAMES[outcome.part.view]}!
          </span>
        )}
      </div>
    </div>
  );
}
