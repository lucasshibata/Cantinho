"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { fitOffers, roundSummary } from "./host-logic";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { BREEZE_YIELD, STRONG_YIELD } from "./constants";
import { BundleLine, GuildEmblem, Paper, SKY } from "./look";
import { INVENTION_TEXT, SECTOR_NAME } from "./texts";
import type { HostView, ResolvedAction } from "./types";

/** Lines the offer wall has room for, below trades and inventions. */
const OFFER_LINES = 7;
const SHOWN_TRADES = 3;
const SHOWN_INVENTIONS = 2;
const SHOWN_HISTORY = 4;

export interface PanelProps {
  view: HostView;
  who: WhoFn;
}

function Sheet({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Paper className={cn("flex min-h-0 flex-col gap-2 overflow-hidden px-4 py-3", className)}>
      {title && <h3 className="text-[1.4rem] font-black leading-tight">{title}</h3>}
      {children}
    </Paper>
  );
}

/** One row per active player with a mark on the ones already done. */
function Waiting({ view, who, done, todo }: PanelProps & { done: string; todo: string }) {
  return (
    <ul className="flex flex-col gap-1 text-[1.25rem]">
      {view.seats
        .filter((s) => !s.removed)
        .map((seat) => (
          <li key={seat.playerId} className="flex items-center justify-between gap-2">
            <PlayerTag who={who(seat.playerId)} />
            <span
              className="shrink-0 rounded-full px-3 font-black"
              style={
                seat.ready
                  ? { background: "#1f6b3a", color: SKY.cream }
                  : { border: `2px solid ${SKY.ink}` }
              }
            >
              {seat.ready && <Icon name="check" />} {seat.ready ? done : todo}
            </span>
          </li>
        ))}
    </ul>
  );
}

function PlacementPanel({ view, who }: PanelProps) {
  const turn = view.placement;
  return (
    <Sheet>
      {turn && (
        <>
          <p className="text-[1.3rem] font-bold">{HOST.placementTurn}</p>
          <PlayerTag key={turn.playerId} who={who(turn.playerId)} className="vt-card text-[2rem]" />
          <p className="text-[1.2rem] leading-snug">{HOST.placementHint}</p>
          <p className="text-[1.2rem] font-bold">{HOST.placementLeft(turn.turnsLeft)}</p>
        </>
      )}
    </Sheet>
  );
}

function WindRow({
  view,
  sector,
  name,
  amount,
  color,
}: {
  view: HostView;
  sector: number;
  name: string;
  amount: number;
  color: string;
}) {
  const blocked = view.storm?.sector === sector;
  return (
    <div className="vt-card rounded-xl px-3 py-2 text-white" style={{ background: color }}>
      <p className="text-[1.2rem] font-bold">{name}</p>
      <p className="text-[2rem] font-black leading-tight">{SECTOR_NAME[sector]}</p>
      <p className="text-[1.2rem] font-bold">{blocked ? HOST.stormBlocks : HOST.yields(amount)}</p>
    </div>
  );
}

function WindPanel({ view, who }: PanelProps) {
  if (!view.wind) return null;
  return (
    <Sheet>
      <WindRow
        view={view}
        sector={view.wind.strong}
        name={HOST.strong}
        amount={STRONG_YIELD}
        color="#2c6590"
      />
      <WindRow
        view={view}
        sector={view.wind.breeze}
        name={HOST.breeze}
        amount={BREEZE_YIELD}
        color="#5b4d99"
      />
      <p className="text-[1.15rem] font-bold">{HOST.atelierDouble}</p>
      {view.choosingIds.length > 0 ? (
        <>
          <h3 className="text-[1.25rem] font-black leading-tight">{HOST.choosing}</h3>
          <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[1.15rem]">
            {view.choosingIds.map((id) => (
              <li key={id} className="min-w-0">
                <PlayerTag who={who(id)} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-[1.2rem]">{HOST.everyoneProduced}</p>
      )}
    </Sheet>
  );
}

function FairPanel({ view, who }: PanelProps) {
  const { shown, hidden } = fitOffers(view.publicOffers, OFFER_LINES);
  const trades = view.trades.slice(-SHOWN_TRADES).reverse();
  const inventions = view.playedInventions.slice(-SHOWN_INVENTIONS);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <Sheet title={HOST.offers} className="shrink-0">
        {shown.length === 0 && <p className="text-[1.2rem]">{HOST.noOffers}</p>}
        <ul className="flex flex-col gap-1">
          {shown.map((offer) => (
            <li
              key={offer.id}
              className="vt-card flex flex-wrap items-center gap-x-[0.4em] rounded-lg border-l-[0.5rem] px-2 text-[1.15rem] leading-[1.7]"
              style={{ borderColor: who(offer.fromId).color, background: "#fbe8c2" }}
            >
              <span className="flex w-[8.5rem] min-w-0 items-center gap-1 font-black">
                <GuildEmblem
                  guild={who(offer.fromId).guild}
                  color={who(offer.fromId).color}
                  className="align-middle"
                />
                <span className="truncate">{who(offer.fromId).name}</span>
              </span>
              <span className="sr-only">{HOST.gives}</span>
              <BundleLine value={offer.give} />
              <span className="font-black" aria-hidden>
                →
              </span>
              <span className="sr-only">{HOST.wants}</span>
              <BundleLine value={offer.want} />
            </li>
          ))}
        </ul>
        {hidden > 0 && <p className="text-[1.1rem] font-bold">{HOST.moreOffers(hidden)}</p>}
      </Sheet>
      {(trades.length > 0 || inventions.length > 0) && (
        <ul className="flex min-h-0 flex-col gap-1 overflow-hidden text-[1.15rem] font-bold">
          {trades.map((t) => (
            <li
              key={t.id}
              className="vt-card flex min-w-0 items-center gap-2 rounded-xl px-3 py-1"
              style={{ background: "#1f6b3a", color: SKY.cream }}
            >
              <Icon name="handshake" />
              <span className="truncate">
                {t.bId === null
                  ? HOST.bankTraded(who(t.aId).name)
                  : HOST.traded(who(t.aId).name, who(t.bId).name)}
              </span>
            </li>
          ))}
          {inventions.map((p, i) => (
            <li
              key={`${view.playedInventions.length - inventions.length + i}`}
              className="vt-card flex min-w-0 items-center gap-2 rounded-xl px-3 py-1"
              style={{ background: SKY.peach, color: SKY.ink }}
            >
              <Icon name="sparkles" />
              <span className="truncate">
                {HOST.invented(who(p.playerId).name, INVENTION_TEXT[p.kind].name)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ResolvedCard({ item, who }: { item: ResolvedAction; who: WhoFn }) {
  const kind = item.action.kind;
  return (
    <Sheet className="vt-card">
      <PlayerTag who={who(item.playerId)} className="text-[1.75rem]" />
      <p className="text-[1.4rem] font-bold leading-snug">
        {item.ok ? HOST.did[kind] : HOST.tried[kind]}
      </p>
      {item.order && (
        <div
          className="rounded-xl border-4 border-dashed px-3 py-2"
          style={{ borderColor: SKY.rose }}
        >
          <p className="text-[1.35rem] font-black leading-tight">{item.order.name}</p>
          <p className="flex items-center justify-between gap-2">
            <BundleLine value={item.order.cost} className="text-[1.5rem]" />
            <span className="flex items-center gap-1 text-[1.5rem] font-black">
              <Icon name="star" />
              {item.order.prestige}
            </span>
          </p>
        </div>
      )}
      <p
        className="flex items-center gap-2 rounded-xl px-3 py-1 text-[1.35rem] font-black leading-snug"
        style={{ background: item.ok ? "#1f6b3a" : "#b3261e", color: SKY.cream }}
      >
        <Icon name={item.ok ? "checkCircle" : "cross"} />
        <span>{item.ok ? HOST.worked : (item.reason ?? HOST.cancelled)}</span>
      </p>
      {item.prestigeGained > 0 && (
        <p className="text-center text-[2rem] font-black" style={{ color: "#8a4b00" }}>
          <Icon name="star" /> {HOST.prestigeGain(item.prestigeGained)}
        </p>
      )}
    </Sheet>
  );
}

function ResolutionPanel({ view, who }: PanelProps) {
  const last = view.resolved.at(-1);
  if (!last) {
    return (
      <Sheet>
        <p className="text-[1.75rem] font-black leading-snug">{HOST.nothingPlanned}</p>
      </Sheet>
    );
  }
  const history = view.resolved.slice(0, -1).slice(-SHOWN_HISTORY).reverse();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div key={view.resolved.length} className="shrink-0">
        <ResolvedCard item={last} who={who} />
      </div>
      <ul className="flex min-h-0 flex-col gap-1 overflow-hidden text-[1.1rem]">
        {history.map((item, i) => (
          <li
            key={view.resolved.length - i}
            className="flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-[0.1rem]"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <PlayerTag who={who(item.playerId)} />
            <span className="shrink-0">
              {HOST.did[item.action.kind].split(" ").at(-1)}{" "}
              <Icon name={item.ok ? "check" : "cross"} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RoundEndPanel({ view, who }: PanelProps) {
  const rows = roundSummary(view.resolved, view.initiative);
  return (
    <Sheet title={HOST.summary}>
      <ul className="flex flex-col gap-2 text-[1.2rem]">
        {rows.map((row) => (
          <li key={row.playerId} className="vt-card flex items-center justify-between gap-2">
            <PlayerTag who={who(row.playerId)} />
            <span className="shrink-0 text-right font-bold">
              {HOST.summaryDone(row.done)}
              {row.prestige > 0 && (
                <b className="ml-2 text-[1.4rem]">{HOST.prestigeGain(row.prestige)}</b>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** What the phase shows under the clock. */
export function PhasePanel({ view, who }: PanelProps) {
  switch (view.phase) {
    case "placement":
      return <PlacementPanel view={view} who={who} />;
    case "wind":
      return <WindPanel view={view} who={who} />;
    case "fair":
      return <FairPanel view={view} who={who} />;
    case "planning":
      return (
        <Sheet title={HOST.planningTitle}>
          <p className="text-[1.2rem]">{HOST.planningHint}</p>
          <Waiting view={view} who={who} done={HOST.ready} todo={HOST.thinking} />
        </Sheet>
      );
    case "resolution":
      return <ResolutionPanel view={view} who={who} />;
    case "round_end":
      return <RoundEndPanel view={view} who={who} />;
    case "storm_vote":
      return (
        <Sheet title={HOST.voteTitle}>
          <p className="text-[1.2rem]">{HOST.voteHint}</p>
          <Waiting view={view} who={who} done={HOST.voted} todo={HOST.thinking} />
        </Sheet>
      );
    case "storm_result":
      return view.storm ? (
        <Sheet>
          <p className="text-[1.75rem] font-black leading-snug">
            {HOST.stormResult(view.storm.sector)}
          </p>
          <p className="text-[1.3rem]">{HOST.stormEffect(view.storm.roundsLeft)}</p>
        </Sheet>
      ) : null;
    case "intro":
    case "final":
      return null;
  }
}
