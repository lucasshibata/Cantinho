"use client";

import { cn } from "@party-games/ui";
import { ACTION_ART, ART, eventArt, frame } from "./art";
import { HostClock } from "./host-clock";
import { Reveal } from "./host-reveal";
import { InfluenceCard, Picture } from "./look";
import {
  claimedCharacter, declarationText, describeEvent, type NameOf,
} from "./text";
import type { ActionInfo, HostView, WindowStage } from "./types";

const COLUMN = "flex h-full flex-col items-center justify-center gap-[0.7em] text-center";

function question(stage: WindowStage, action: ActionInfo, nameOf: NameOf): string {
  if (stage === "challenge_action") return "Alguém contesta?";
  if (stage === "challenge_block") return "Alguém contesta o bloqueio?";
  return action.targetId ? `${nameOf(action.targetId)} vai bloquear?` : "Alguém bloqueia?";
}

/** A picture on a light disc: some icons are as dark as the panel. */
function Disc({ src, className }: { src: string; className: string }) {
  return (
    <span className={cn("grid animate-pop-in place-items-center rounded-full bg-[#fff6e0]", className)}>
      <Picture src={src} className="size-[74%]" />
    </span>
  );
}

/** Who declared what against whom, with the claimed card and, if any, the block. */
function Announcement({ action, nameOf }: { action: ActionInfo; nameOf: NameOf }) {
  const claimed = claimedCharacter(action.kind);
  const { block } = action;
  const width = block ? "6em" : "7em";
  return (
    <>
      <p key={declarationText(action, nameOf)} className={cn("animate-pop-in text-balance leading-[1.1]", block ? "line-clamp-2 text-[1.7em]" : "line-clamp-3 text-[2.1em]")}>
        {declarationText(action, nameOf)}
      </p>
      <div className="flex items-center justify-center gap-[1.4em]">
        {claimed ? (
          <InfluenceCard character={claimed} width={width} />
        ) : (
          <Disc src={ACTION_ART[action.kind]} className="size-[9em]" />
        )}
        {block && (
          <>
            <Disc src={ART.block} className="size-[5.5em]" />
            <InfluenceCard character={block.character} width={width} className="animate-pop-in" />
          </>
        )}
      </div>
      {block && (
        <p className="max-w-full truncate text-[1.6em] leading-tight text-pop-cyan">{nameOf(block.byId)} bloqueia</p>
      )}
    </>
  );
}

function Recap({ view, nameOf }: { view: HostView; nameOf: NameOf }) {
  const last = view.log.findLast(({ event }) => eventArt(event) !== null);
  const art = last ? eventArt(last.event) : null;
  const lines = view.log
    .flatMap(({ seq, event }) => {
      const text = describeEvent(event, nameOf);
      return text ? [{ seq, text }] : [];
    })
    .slice(-3);
  return (
    <div className={COLUMN}>
      {last && art && <Disc key={last.seq} src={art} className="size-[8em]" />}
      <ul className="flex flex-col items-center gap-[0.7em]">
      {lines.map((line, i) => (
        <li
          key={line.seq}
          className={cn(
            "animate-pop-in text-balance leading-[1.15]",
            i === lines.length - 1 ? "text-[2.6em]" : "text-[1.6em] text-white/70",
          )}
        >
          {line.text}
        </li>
      ))}
      </ul>
    </div>
  );
}

function Body({ view, nameOf }: { view: HostView; nameOf: NameOf }) {
  const { phase, action } = view;
  if (phase === "reveal" && view.reveal) {
    const { claimantId, challengerId, character } = view.reveal;
    return <Reveal key={`${claimantId}-${challengerId}-${character}`} reveal={view.reveal} nameOf={nameOf} />;
  }
  if (phase === "react" && action && view.window) {
    return (
      <div className={COLUMN}>
        <Announcement action={action} nameOf={nameOf} />
        <div className="w-full">
          <p className="truncate text-[1.9em] leading-tight text-pop-yellow">{question(view.window.stage, action, nameOf)}</p>
          <HostClock view={view} />
        </div>
      </div>
    );
  }
  if (phase === "lose" && view.loss) {
    return (
      <div className={COLUMN}>
        <Picture src={ART.skull} className="h-[7em]" />
        <p className="text-balance text-[2.6em] leading-[1.15]">
          {nameOf(view.loss.playerId)} está escolhendo qual influência perder
        </p>
        <HostClock view={view} />
      </div>
    );
  }
  if (phase === "exchange" && action) {
    return (
      <div className={COLUMN}>
        <div className="flex gap-[1em]">
          <InfluenceCard character={null} width="6em" className="-rotate-6 animate-pulse" />
          <InfluenceCard character={null} width="6em" className="rotate-6 animate-pulse" />
        </div>
        <p className="text-balance text-[2.6em] leading-[1.15]">
          {nameOf(action.actorId)} está escolhendo cartas do baralho
        </p>
        <HostClock view={view} />
      </div>
    );
  }
  if (phase === "turn" && view.turnId) {
    return (
      <div className={COLUMN}>
        <Picture key={`bell-${view.turnSeq}`} src={ART.bellRinging} className="cv-bell h-[6em]" />
        <p key={view.turnSeq} className="animate-pop-in text-balance line-clamp-2 text-[3.6em] leading-[1.05] text-pop-yellow">
          Vez de {nameOf(view.turnId)}
        </p>
        <p className="text-[1.6em]">Escolha uma ação no celular</p>
        <HostClock view={view} />
      </div>
    );
  }
  return <Recap view={view} nameOf={nameOf} />;
}

/** The box in the middle of the table. */
export function Center({ view, nameOf }: { view: HostView; nameOf: NameOf }) {
  return (
    <div className="h-full w-full px-[1.6em]" style={frame("panel", "1.8em")} aria-live="polite">
      <Body view={view} nameOf={nameOf} />
    </div>
  );
}
