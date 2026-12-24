"use client";

import { Icon, cn } from "@party-games/ui";
import { dieFace, type KeyedEvent } from "./anim";
import { CardView } from "./card-view";
import { monsterTreasures, signed } from "./labels";
import { TV_ART, goblinPose } from "./tv-art";
import { Art, Goblin, Parchment } from "./tv-look";
import type { CombatSummaryView, CombatView, HostView, PublicPlayerInfo } from "./types";

function nameOf(players: PublicPlayerInfo[], id: string | null): string {
  return players.find((p) => p.id === id)?.name ?? "?";
}

function PowerShield({ label, power, winning, side }: { label: string; power: number; winning: boolean; side: "heroes" | "monsters" }) {
  return (
    <div className={cn("flex w-[8rem] min-w-0 flex-col items-center transition-transform", winning ? "scale-105" : "opacity-75")}>
      <div
        className="flex h-[6.9rem] w-[6rem] items-center justify-center bg-contain bg-center bg-no-repeat pb-[0.4rem]"
        style={{ backgroundImage: `url(${side === "heroes" ? TV_ART.heroShield : TV_ART.monsterShield})` }}
      >
        <span className="text-[3rem] font-black leading-none tabular-nums text-white [text-shadow:0_3px_0_#1c0f06]">{power}</span>
      </div>
      <span className="line-clamp-2 text-center text-[1.05rem] font-bold leading-tight text-white">{label}</span>
    </div>
  );
}

/** "Ganhando" / "Perdendo" on a cloth banner. */
function StatusRibbon({ winning }: { winning: boolean }) {
  return (
    <div
      className="mx-auto flex h-[4.8rem] w-[11.2rem] shrink-0 justify-center bg-[length:100%_100%] pt-[0.95rem] text-[1.5rem] font-black leading-none text-white [text-shadow:0_2px_0_#1c0f06]"
      style={{ backgroundImage: `url(${winning ? TV_ART.winningRibbon : TV_ART.losingRibbon})` }}
      aria-live="polite"
    >
      {winning ? "Ganhando" : "Perdendo"}
    </div>
  );
}

/** A number over a piece of art, over a top corner of the monster card. */
function CornerBadge({ src, label, value, className }: { src: string; label: string; value: number; className?: string }) {
  return (
    <span
      aria-label={`${label} ${value}`}
      className={cn(
        "absolute flex items-center justify-center bg-contain bg-center bg-no-repeat font-black leading-none text-white [text-shadow:0_2px_0_#1c0f06,0_0_0.4rem_#1c0f06]",
        className,
      )}
      style={{ backgroundImage: `url(${src})` }}
    >
      {value}
    </span>
  );
}

function FleeStrip({ combat, players, event }: { combat: CombatView; players: PublicPlayerInfo[]; event: KeyedEvent | null }) {
  const next = combat.nextFlee;
  return (
    <div className="flex flex-wrap items-center justify-center gap-[0.4rem]">
      {combat.fleeRolls.slice(-2).map((roll, i) => (
        <div
          key={i}
          className={cn(
            "flex items-center gap-[0.4rem] rounded-[1rem] px-[0.7rem] py-[0.2rem] text-[1.1rem] font-black leading-tight",
            roll.success ? "bg-emerald-300 text-emerald-950" : "bg-red-300 text-red-950",
          )}
        >
          <span aria-hidden className="text-[2rem] leading-none">
            {dieFace(roll.die)}
          </span>
          <span>
            {nameOf(players, roll.playerId)}: {roll.die}
            {roll.bonus !== 0 ? ` ${signed(roll.bonus)}` : ""} · {roll.success ? "escapou!" : "não escapou!"}
          </span>
        </div>
      ))}
      {next && (
        <div className="flex items-center gap-[0.5rem] rounded-[1rem] bg-ink-2/85 px-[0.8rem] py-[0.2rem] text-[1.1rem] font-black">
          <span
            key={event?.key ?? "d"}
            aria-hidden
            className="db-shake text-[2rem] leading-none"
          >
            <Icon name="dice" />
          </span>
          {nameOf(players, next.playerId)} vai rolar…
        </div>
      )}
    </div>
  );
}

export function CombatPanel({ view, combat, event }: { view: HostView; combat: CombatView; event: KeyedEvent | null }) {
  const players = view.players;
  const fleeing = view.phase === "flee";
  const pair = combat.monsters.length > 1;
  // Help, modifiers and flee rolls need room: the card gives it.
  const crowded = fleeing || combat.help !== null || combat.monsters.some((m) => m.modifiers.length > 0);
  const badge = pair ? "-top-[0.6rem] h-[3.1rem] w-[3.1rem] text-[1.5rem]" : "-top-[0.6rem] h-[4rem] w-[4rem] text-[1.9rem]";
  const waiting = players.filter((p) => !p.dead && p.id !== combat.fighterId && !combat.passed.includes(p.id) && !p.isBot);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[0.5rem] overflow-y-auto overflow-x-hidden [scrollbar-width:none]">
      <StatusRibbon winning={combat.winning} />
      <div className="flex items-start justify-between">
        <PowerShield
          side="heroes"
          label={`${nameOf(players, combat.fighterId)}${combat.helperId ? ` + ${nameOf(players, combat.helperId)}` : ""}`}
          power={combat.playerPower}
          winning={combat.winning}
        />
        <Art src={TV_ART.swords} className="mt-[1.4rem] w-[3.6rem]" />
        <PowerShield
          side="monsters"
          label={combat.monsters.length > 1 ? "Monstros" : "Monstro"}
          power={combat.monsterPower}
          winning={!combat.winning}
        />
      </div>
      <div className="flex flex-wrap items-start justify-center gap-[0.4rem] pt-[0.6rem]">
        {combat.monsters.map(({ card, modifiers, power }) => (
          <div key={card.id} className={cn("db-flip flex flex-col items-center gap-[0.3rem]", pair && "w-[9rem]")}>
            <div className="relative p-[0.3rem]">
              <CardView card={card} size={pair ? "pair" : crowded ? "result" : "lg"} compact />
              <CornerBadge src={TV_ART.seal} label="Poder" value={power} className={cn(badge, pair ? "left-0" : "-left-[1.2rem]")} />
              {card.kind === "monster" && (
                <CornerBadge
                  src={TV_ART.chest}
                  label="Tesouros"
                  value={monsterTreasures(card, modifiers)}
                  className={cn(badge, pair ? "right-0" : "-right-[1.2rem]")}
                />
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-[0.3rem]">
              {modifiers.map((m) => (
                <span key={m.id} className="rounded-[0.8rem] bg-amber-300 px-[0.6rem] text-center text-[1rem] font-black leading-tight text-amber-950">
                  <Icon name="sparkles" /> {m.name} {m.kind === "modifier" ? signed(m.value) : ""}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      {combat.help && (
        <span className="mx-auto rounded-full bg-sky-300 px-[0.9rem] py-[0.2rem] text-center text-[1.1rem] font-bold text-sky-950">
          <Icon name="handshake" /> {nameOf(players, combat.help.helperId)}{" "}
          {combat.help.status === "pending" ? "foi convidado" : combat.help.status === "countered" ? "pede" : "ajuda"}
          {combat.help.status === "countered" ? " " : " por "}
          {combat.help.share} {combat.help.share === 1 ? "tesouro" : "tesouros"}
        </span>
      )}
      {!fleeing && (
        <Parchment className="mt-auto text-[1.15rem]">
          {waiting.length === 0
            ? "Todos passaram"
            : waiting.length > 2
              ? `Faltam ${waiting.length} jogadores passarem`
              : `${waiting.length === 1 ? "Falta" : "Faltam"} passar: ${waiting.map((p) => p.name).join(" e ")}`}
        </Parchment>
      )}
      {(fleeing || combat.fleeRolls.length > 0) && <FleeStrip combat={combat} players={players} event={event} />}
    </div>
  );
}

export function DoorPanel({ view }: { view: HostView }) {
  const active = view.players.find((p) => p.id === view.activeId);
  const setup = view.phase === "setup";
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1rem] overflow-y-auto overflow-x-hidden text-center [scrollbar-width:none]">
      {view.doorCard ? (
        <div key={view.doorCard.id + view.turn} className="db-flip p-[0.3rem]">
          <CardView card={view.doorCard} size="lg" />
        </div>
      ) : (
        <Art src={TV_ART.door} className={setup ? "h-[14rem]" : "h-[18rem]"} />
      )}
      <Goblin pose={goblinPose(view.phase, null)} className={setup ? "h-[8.5rem]" : "h-[11rem]"} />
      <Parchment className="shrink-0 text-[1.5rem]">
        {view.phase === "door" && `${active?.name ?? "?"}, chute a porta!`}
        {view.phase === "trouble" && `${active?.name ?? "?"} procura encrenca ou saqueia a sala`}
        {view.phase === "charity" && `${active?.name ?? "?"} está com cartas demais: caridade!`}
        {setup && "Todo mundo se equipando… (toque em Pronto no celular)"}
      </Parchment>
      {setup && (
        <ul aria-label="Quem está pronto" className="flex flex-wrap justify-center gap-[0.5rem] text-[1.1rem] font-black">
          {view.players.map((p) => {
            const ready = view.readyIds.includes(p.id);
            return (
              <li
                key={p.id}
                className={ready ? "rounded-full bg-emerald-300 px-[0.9rem] py-[0.2rem] text-emerald-950" : "rounded-full bg-ink-3/90 px-[0.9rem] py-[0.2rem] text-white/80"}
              >
                <Icon name={ready ? "checkCircle" : "hourglass"} /> {p.name}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function outcomeText(summary: CombatSummaryView, players: PublicPlayerInfo[]): string {
  const who = nameOf(players, summary.fighterId);
  const both = summary.helperId !== null;
  const helper = both ? ` e ${nameOf(players, summary.helperId)}` : "";
  switch (summary.outcome) {
    case "won": {
      const levels = `${summary.levels} ${summary.levels === 1 ? "nível" : "níveis"}`;
      const treasures = `${summary.treasures} ${summary.treasures === 1 ? "tesouro" : "tesouros"}`;
      return `${who}${helper} ${both ? "venceram" : "venceu"}! +${levels} e ${treasures}`;
    }
    case "escaped":
      return `${who}${helper} ${both ? "fugiram" : "fugiu"} sem nem rolar o dado`;
    case "fled":
      return `${who}${helper} ${both ? "conseguiram" : "conseguiu"} escapar`;
    case "caught":
      return `${who}${helper} não ${both ? "escaparam e sofreram" : "escapou e sofreu"} a Coisa Ruim`;
  }
}

/** Keeps the finished combat on the TV until the next card is drawn, so there is time to read it. */
export function ResultPanel({ view, summary }: { view: HostView; summary: CombatSummaryView }) {
  const active = view.players.find((p) => p.id === view.activeId);
  const next =
    view.phase === "door"
      ? `Próxima: vez de ${active?.name ?? "?"}`
      : view.phase === "charity"
        ? `${active?.name ?? "?"} está com cartas demais: caridade!`
        : "";
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[0.6rem] overflow-y-auto overflow-x-hidden text-center [scrollbar-width:none]">
      <Goblin pose={goblinPose(view.phase, summary.outcome)} className="h-[9.5rem]" />
      <div className="w-full shrink-0" aria-live="polite">
        <Parchment className="text-[1.3rem]">{outcomeText(summary, view.players)}</Parchment>
      </div>
      <div className="flex flex-wrap items-start justify-center gap-[0.75rem] p-[0.3rem]">
        {summary.monsters.map((card) => (
          <CardView
            key={card.id}
            card={card}
            size={summary.monsters.length > 1 ? "pair" : "result"}
            className={summary.outcome === "won" ? "opacity-70" : undefined}
            compact
          />
        ))}
      </div>
      <p className="text-[1.25rem] font-bold text-white">
        Heróis {summary.playerPower} × {summary.monsterPower} Monstros
      </p>
      {next && <p className="text-[1.4rem] font-black leading-tight text-pop-yellow">{next}</p>}
    </div>
  );
}
