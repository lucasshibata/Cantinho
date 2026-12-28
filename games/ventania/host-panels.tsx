"use client";

import { DICE_THROW_MS } from "@party-games/dice";
import { Icon, cn, playClip } from "@party-games/ui";
import { useEffect, type ReactNode } from "react";
import { GuardianIcon, isleLabel } from "./board-map";
import { GUARDIAN_ROLL } from "./constants";
import { Die, useThrownDice } from "./host-dice";
import { fitOffers, gainsByPlayer, logText } from "./host-logic";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { BundleLine, GuildEmblem, Paper, SKY, frameStyle } from "./look";
import { mapOf } from "./map";
import { landedSound } from "./sounds";
import type { HostView, LogEntry } from "./types";

/** Lines the offer wall and the log have room for. */
const OFFER_LINES = 4;
const LOG_LINES = 6;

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
    <Paper
      className={cn(
        "flex min-h-0 flex-col gap-[0.5em] overflow-hidden px-[1.2em] py-[1em]",
        className,
      )}
    >
      {title && <h3 className="text-[1.35em] font-black leading-tight">{title}</h3>}
      {children}
    </Paper>
  );
}

function PlacementPanel({ view, who }: PanelProps) {
  const round = view.placementRound;
  if (view.activeId === null || round === null) return null;
  return (
    <Sheet>
      <p className="text-[1.5em] font-black leading-tight">{HOST.placementRound[round]}</p>
      <PlayerTag key={view.activeId} who={who(view.activeId)} className="vt-card text-[1.9em]" />
      <p className="text-[1.35em] leading-snug">{HOST.placementHint[round]}</p>
      {view.placementsLeft !== null && (
        <p className="text-[1.2em] font-bold">{HOST.placementLeft(view.placementsLeft)}</p>
      )}
    </Sheet>
  );
}

function RollPanel({ view, who }: PanelProps) {
  if (view.activeId === null) return null;
  return (
    <Sheet className="items-center text-center">
      <p className="vt-card line-clamp-3 text-[2.1em] font-black leading-tight [overflow-wrap:anywhere]">
        {HOST.rollNow(who(view.activeId).name)}
      </p>
      <div className="vt-shake flex gap-[0.25em] text-[6em]">
        <Die value={5} />
        <Die value={2} />
      </div>
      <p className="text-[1.3em] font-bold">{HOST.rollHint}</p>
    </Sheet>
  );
}

/** The isle with the rolled number that the Guardian kept from producing. */
function blockedIsle(view: HostView, sum: number): string | null {
  const isle = view.isles[view.guardian];
  return isle?.number === sum && mapOf(view.mapSize).isle(view.guardian)
    ? isleLabel(view.guardian, view.isles)
    : null;
}

function DicePanel({ view, who }: PanelProps) {
  const { tray, flying } = useThrownDice(view.dice);
  const sum = view.dice ? view.dice[0] + view.dice[1] : 0;
  // The panel is new on every roll: this runs once, when the dice land.
  const landed = flying ? null : landedSound(view);
  useEffect(() => {
    if (landed) playClip(landed);
  }, [landed]);
  if (!view.dice) return null;
  const rows = gainsByPlayer(view.production, view.turnOrder);
  const blocked = blockedIsle(view, sum);
  const reveal = { animationDelay: `${DICE_THROW_MS}ms` };
  return (
    <Sheet className="text-center">
      {tray("gap-[0.25em] text-[7.5em]")}
      <p className="vt-card text-[3em] font-black leading-none tabular-nums" style={reveal}>
        {HOST.diceSum(view.dice[0], view.dice[1])}
      </p>
      {sum === GUARDIAN_ROLL ? (
        <div
          className="vt-card flex flex-col items-center gap-[0.3em] px-[1.2em] py-[1em]"
          style={{ ...frameStyle("night"), ...reveal, color: SKY.cream }}
        >
          <GuardianIcon pose="roar" className="h-[9em] w-[9em]" />
          <p className="text-[1.8em] font-black leading-tight" style={{ color: "#ffc93c" }}>
            {HOST.woke}
          </p>
          <p className="text-[1.2em] leading-snug">{HOST.wokeHint}</p>
        </div>
      ) : (
        <div className="vt-card flex min-h-0 flex-col gap-[0.3em] text-left" style={reveal}>
          {rows.length === 0 && (
            <p className="text-center text-[1.6em] font-black">{HOST.nobody}</p>
          )}
          {rows.map((row) => (
            <div key={row.playerId} className="flex items-center justify-between gap-2">
              <PlayerTag who={who(row.playerId)} className="text-[1.25em]" />
              <BundleLine value={row.gains} className="shrink-0 justify-end text-[1.4em]" />
            </div>
          ))}
          {blocked && (
            <p className="flex items-center justify-center gap-2 text-[1.15em] font-bold">
              <GuardianIcon /> {HOST.blockedByGuardian(blocked)}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** The roll of this turn, small, above what happens next. */
function RollResult({ dice }: { dice: HostView["dice"] }) {
  if (!dice) return null;
  return (
    <Paper className="flex shrink-0 items-center justify-center gap-[0.6em] py-[0.8em]">
      <Die value={dice[0]} className="text-[3em]" />
      <Die value={dice[1]} className="text-[3em]" />
      <span className="text-[2.6em] font-black leading-none tabular-nums">
        = {dice[0] + dice[1]}
      </span>
    </Paper>
  );
}

function Log({ view, who }: PanelProps) {
  const entries = view.log.slice(-LOG_LINES).reverse();
  const nameOf = (id: string) => who(id).name;
  const line = (entry: LogEntry) => logText(entry, nameOf, view.isles);
  return (
    <Sheet title={HOST.logTitle} className="flex-1">
      {entries.length === 0 && <p className="text-[1.2em]">{HOST.logEmpty}</p>}
      <ul className="flex min-h-0 flex-col gap-[0.3em] overflow-hidden">
        {entries.map((entry) => (
          <li key={entry.id} className="vt-card flex shrink-0 items-start gap-[0.4em]">
            <GuildEmblem
              guild={who(entry.playerId).guild}
              color={who(entry.playerId).color}
              className="text-[1.15em]"
            />
            <span className="line-clamp-2 min-w-0 text-[1.15em] leading-tight [overflow-wrap:anywhere]">
              <b>{nameOf(entry.playerId)}</b> {line(entry)}
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Offers({ view, who }: PanelProps) {
  const { shown, hidden } = fitOffers(view.publicOffers, OFFER_LINES);
  return (
    <Sheet title={HOST.offers} className="shrink-0">
      {shown.length === 0 && <p className="text-[1.15em] leading-snug">{HOST.noOffers}</p>}
      <ul className="flex flex-col gap-[0.3em]">
        {shown.map((offer) => (
          <li
            key={offer.id}
            className="vt-card flex flex-wrap items-center gap-x-[0.5em] rounded-lg border-l-[0.5em] px-[0.5em] leading-[1.7]"
            style={{ borderColor: who(offer.fromId).color, background: "#fbe8c2" }}
          >
            <span className="flex w-[8em] min-w-0 items-center gap-1 text-[1.15em] font-black">
              <GuildEmblem
                guild={who(offer.fromId).guild}
                color={who(offer.fromId).color}
                className="align-middle"
              />
              <span className="truncate">{who(offer.fromId).name}</span>
            </span>
            <span className="sr-only">{HOST.gives}</span>
            <BundleLine value={offer.give} className="text-[1.2em]" />
            <span className="font-black" aria-hidden>
              →
            </span>
            <span className="sr-only">{HOST.wants}</span>
            <BundleLine value={offer.want} className="text-[1.2em]" />
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-[1.05em] font-bold">{HOST.moreOffers(hidden)}</p>}
    </Sheet>
  );
}

function TributePanel({ view, who }: PanelProps) {
  const paid = view.log.flatMap((e) => (e.kind === "tribute" ? [e] : []));
  return (
    <Sheet title={HOST.tributeTitle}>
      {view.tribute.length + paid.length < 5 && (
        <GuardianIcon pose="tribute" className="h-[8em] w-full" />
      )}
      <p className="text-[1.2em] leading-snug">{HOST.tributeHint}</p>
      <ul className="flex flex-col gap-[0.4em]">
        {view.tribute.map((t) => (
          <li key={t.playerId} className="flex items-center justify-between gap-2">
            <PlayerTag who={who(t.playerId)} className="text-[1.35em]" />
            <span
              className="shrink-0 rounded-full px-[0.7em] text-[1.35em] font-black"
              style={{ background: "#b3261e", color: SKY.cream }}
            >
              {HOST.owes(t.count)}
            </span>
          </li>
        ))}
        {paid.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2">
            <PlayerTag who={who(e.playerId)} className="text-[1.25em]" />
            <span className="shrink-0 text-[1.2em] font-bold" style={{ color: "#1f6b3a" }}>
              <Icon name="check" /> {HOST.paid(e.count)}
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function GuardianPanel({ view, who }: PanelProps) {
  if (view.activeId === null) return null;
  return (
    <Sheet className="items-center text-center">
      <GuardianIcon pose="flying" className="h-[9em] w-[12em]" />
      <p className="line-clamp-3 text-[1.8em] font-black leading-tight [overflow-wrap:anywhere]">
        {HOST.guardianMoving(who(view.activeId).name)}
      </p>
      <p className="text-[1.25em] font-bold">
        {HOST.guardianAt(isleLabel(view.guardian, view.isles))}
      </p>
      <p className="text-[1.2em] leading-snug">{HOST.guardianHint}</p>
    </Sheet>
  );
}

/** What the phase shows under the clock. */
export function PhasePanel({ view, who }: PanelProps) {
  switch (view.phase) {
    case "placement":
      return <PlacementPanel view={view} who={who} />;
    case "roll":
      return <RollPanel view={view} who={who} />;
    case "dice":
      return <DicePanel key={view.phaseSeq} view={view} who={who} />;
    case "tribute":
      return (
        <>
          <RollResult dice={view.dice} />
          <TributePanel view={view} who={who} />
        </>
      );
    case "guardian":
      return (
        <>
          <RollResult dice={view.dice} />
          <GuardianPanel view={view} who={who} />
        </>
      );
    case "turn":
      return (
        <>
          <RollResult dice={view.dice} />
          <Offers view={view} who={who} />
          <Log view={view} who={who} />
        </>
      );
    case "intro":
    case "final":
      return null;
  }
}
