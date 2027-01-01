"use client";

import { Icon, cn } from "@party-games/ui";
import { HostClock } from "./host-clock";
import { Reveal } from "./host-reveal";
import { ACTION_ICON, InfluenceCard } from "./look";
import {
  ACTION_TEXT, claimedCharacter, declarationText, describeEvent, type NameOf,
} from "./text";
import type { ActionInfo, HostView, WindowStage } from "./types";

const COLUMN = "flex h-full flex-col items-center justify-center gap-[0.7em] text-center";

function question(stage: WindowStage, action: ActionInfo, nameOf: NameOf): string {
  if (stage === "challenge_action") return "Alguém contesta?";
  if (stage === "challenge_block") return "Alguém contesta o bloqueio?";
  return action.targetId ? `${nameOf(action.targetId)} vai bloquear?` : "Alguém bloqueia?";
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
          <span className="grid size-[7em] place-items-center rounded-full bg-ink text-pop-yellow">
            <Icon name={ACTION_ICON[action.kind]} label={ACTION_TEXT[action.kind].name} className="text-[4em]" />
          </span>
        )}
        {block && (
          <>
            <Icon name="cross" className="text-[3em] text-pop-cyan" />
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
  const lines = view.log
    .flatMap(({ seq, event }) => {
      const text = describeEvent(event, nameOf);
      return text ? [{ seq, text }] : [];
    })
    .slice(-3);
  return (
    <ul className={COLUMN}>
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
        <Icon name="skull" className="text-[6em] text-rose-400" />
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
        <p key={view.turnSeq} className="animate-pop-in text-balance text-[4em] leading-[1.05] text-pop-yellow">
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
    <div className="h-full w-full rounded-[2em] bg-ink-2 px-[1.2em]" aria-live="polite">
      <Body view={view} nameOf={nameOf} />
    </div>
  );
}
