"use client";

import { createContext, useContext } from "react";
import { Icon, cn } from "@party-games/ui";
import { cardArtUrl } from "./card-art";
import { ABILITY_TEXT, KIND_ICON, KIND_LABEL, KIND_STYLE, SLOT_ICON, SLOT_LABEL, describeEffects, requirementName, signed } from "./labels";
import type { Card, Requirement } from "./types";

/** Class/race id -> card name, provided by host and controller from the view. */
export const RequirementNamesContext = createContext<Record<string, string>>({});

/** Card face art (apps/web/public). The PNG has a grey margin that CardView crops out. */
const CARD_BACKGROUND = "/dungeon-brawl/fundo_cartas.webp";

const sizes = {
  xs: "w-[4.5rem]",
  sm: "w-24",
  md: "w-36",
  pair: "w-[8.4rem]",
  result: "w-[12rem]",
  lg: "w-56",
  xl: "w-[17rem]",
  fill: "w-full",
} as const;

export interface CardViewProps {
  card: Card | null;
  size?: keyof typeof sizes;
  /** Extra line under the name (e.g. applied modifiers). */
  className?: string;
  selected?: boolean;
  /** Hide the flavor text (compact cards). */
  compact?: boolean;
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-[3cqw] bg-[#4a2f1a] px-[3cqw] py-[1cqw] text-[7cqw] font-black leading-tight text-amber-50">
      {children}
    </span>
  );
}

function CardStats({ card }: { card: Card }) {
  switch (card.kind) {
    case "monster":
      return (
        <div className="flex flex-wrap items-center justify-center gap-[2cqw]">
          <Chip>Nív. {card.level}</Chip>
          <Chip><Icon name="chest" /> {card.treasures}</Chip>
          <Chip><Icon name="star" /> {card.levels}</Chip>
        </div>
      );
    case "item":
      return (
        <div className="flex flex-wrap items-center justify-center gap-[2cqw]">
          <Chip>
            <Icon name={SLOT_ICON[card.slot]} /> {SLOT_LABEL[card.slot]}
            {card.slot === "hands" && card.hands ? ` ×${card.hands}` : ""}
          </Chip>
          <Chip>{signed(card.bonus)}</Chip>
          <Chip><Icon name="coins" /> {card.gold}</Chip>
          {card.big && <Chip><Icon name="heavy" /> Grande</Chip>}
        </div>
      );
    case "potion":
      return (
        <div className="flex flex-wrap items-center justify-center gap-[2cqw]">
          <Chip><Icon name="coins" /> {card.gold}</Chip>
        </div>
      );
    case "modifier":
      return (
        <div className="flex flex-wrap items-center justify-center gap-[2cqw]">
          <Chip>{signed(card.value)} poder</Chip>
          {card.treasureDelta !== 0 && <Chip><Icon name="chest" /> {signed(card.treasureDelta)}</Chip>}
        </div>
      );
    default:
      return null;
  }
}

function CardDetails({ card }: { card: Card }) {
  const names = useContext(RequirementNamesContext);
  const requirementText = (req: Requirement): string => requirementName(req, names);
  const lines: string[] = [];
  if (card.kind === "monster") {
    if (card.badStuff.length > 0) lines.push(`Se fugir falhar: ${describeEffects(card.badStuff)}`);
    if (card.trait?.bonusAgainst)
      lines.push(`${signed(card.trait.bonusAgainst.value)} contra ${requirementText(card.trait.bonusAgainst.against)}`);
    if (card.trait?.fleeModifier) lines.push(`Fuga ${signed(card.trait.fleeModifier)}`);
    if (card.trait?.ignoresUpToLevel) lines.push(`Ignora quem é nível ${card.trait.ignoresUpToLevel} ou menos`);
  } else if (card.kind === "curse") {
    lines.push(describeEffects(card.effects));
  } else if (card.kind === "potion") {
    lines.push(describeEffects(card.effects));
  } else if (card.kind === "item") {
    if (card.restriction) lines.push(`Só para ${requirementText(card.restriction)}`);
    if (card.bonusFor) lines.push(`${signed(card.bonusFor.value)} para ${requirementText(card.bonusFor.for)}`);
  } else if (card.kind === "class" || card.kind === "race") {
    for (const ability of card.abilities) lines.push(ABILITY_TEXT[ability]);
  } else if (card.kind === "level_up") {
    lines.push("Sobe 1 nível (não serve para chegar ao 10)");
  } else if (card.kind === "wandering") {
    lines.push("Jogue com um monstro da sua mão: ele entra na briga");
  }
  return (
    <>
      {lines.map((line) => (
        <p key={line} className="text-[6.5cqw] font-bold leading-tight">
          {line}
        </p>
      ))}
    </>
  );
}

/** Text alternative of a card for screen readers. */
export function cardLabel(card: Card): string {
  return `${KIND_LABEL[card.kind]}: ${card.name}`;
}

/**
 * A card face; `null` renders the back. The outer box is the size container, so inner
 * units (cqw) scale with the card.
 */
export function CardView({ card, size = "md", className, selected = false, compact = false }: CardViewProps) {
  const style = card ? KIND_STYLE[card.kind] : null;
  const art = card ? cardArtUrl(card.id) : null;
  return (
    <div
      role="img"
      aria-label={card ? cardLabel(card) : "Carta virada"}
      className={cn("aspect-[5/7] shrink-0 [container-type:inline-size]", sizes[size], className)}
    >
      <div
        className={cn(
          "relative h-full w-full overflow-hidden rounded-[6cqw] text-center shadow-xl ring-[1.5cqw]",
          card && style ? cn("text-[#3b2410]", selected ? "ring-white" : style.ring) : "flex flex-col items-center justify-center gap-[2cqw] bg-slate-700 p-[5cqw] text-white/40 ring-white/20",
          selected && "scale-[0.97] ring-[3cqw] ring-white",
        )}
      >
        {card && style ? (
          <>
            {/* Background art, cropped to hide the grey margin around the card in the PNG. */}
            <div
              aria-hidden
              className="absolute bg-[length:100%_100%] bg-no-repeat"
              style={{
                backgroundImage: `url(${CARD_BACKGROUND})`,
                left: "-8.38%",
                top: "-6.03%",
                width: "116.76%",
                height: "112.06%",
              }}
            />
            {/* Name: inside the top banner. */}
            <div className="absolute left-[21%] right-[21%] top-[10%] flex h-[8.5%] items-center justify-center">
              <span className="line-clamp-2 text-[6.5cqw] font-black leading-[1.05]">{card.name}</span>
            </div>
            {/* Body: illustration, stats, details and flavor text on the parchment. */}
            <div className="absolute inset-x-[12%] bottom-[9%] top-[20%] flex flex-col items-center gap-[2cqw] overflow-hidden">
              {art && (
                // The art takes whatever height the text leaves, between 22cqw and 50cqw.
                <img
                  src={art}
                  alt=""
                  aria-hidden
                  draggable={false}
                  className="min-h-[22cqw] max-h-[50cqw] w-full flex-1 object-contain drop-shadow-[0_1cqw_0_rgba(59,36,16,0.35)]"
                />
              )}
              <div className="flex shrink-0 flex-col items-center gap-[2cqw]">
                <CardStats card={card} />
                <CardDetails card={card} />
              </div>
              {!compact && (
                <p
                  className={cn(
                    "shrink-0 text-[6.5cqw] font-semibold italic leading-tight opacity-80",
                    art ? "line-clamp-3" : "mt-auto",
                  )}
                >
                  {card.text}
                </p>
              )}
            </div>
            {/* Kind: on the bottom plaque. */}
            <div className="absolute inset-x-[30%] bottom-[2.6%] flex h-[5%] items-center justify-center">
              <span className="whitespace-nowrap text-[5cqw] font-black uppercase tracking-wide">
                <Icon name={KIND_ICON[card.kind]} /> {KIND_LABEL[card.kind]}
              </span>
            </div>
          </>
        ) : (
          <span aria-hidden className="text-[40cqw]">
            <Icon name="doorGate" />
          </span>
        )}
      </div>
    </div>
  );
}

/** One-line chip for a card (used for class, race and equipped items). */
export function CardChip({ card, className, truncate = false }: { card: Card; className?: string; truncate?: boolean }) {
  const style = KIND_STYLE[card.kind];
  const extra = card.kind === "item" ? ` ${signed(card.bonus)}` : "";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-[0.6em] py-[0.15em] text-[1em] font-extrabold",
        truncate && "min-w-0",
        style.bg,
        style.text,
        className,
      )}
      title={card.text}
    >
      <Icon name={card.kind === "item" ? SLOT_ICON[card.slot] : KIND_ICON[card.kind]} />
      <span className={cn(truncate && "min-w-0 truncate")}>{card.name}</span>
      {extra && <span>{extra.trim()}</span>}
    </span>
  );
}
