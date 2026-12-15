"use client";

import { Icon, cn, type IconName } from "@party-games/ui";
import { dieFace, type KeyedEvent } from "./anim";
import { CardView } from "./card-view";
import { monsterTreasures, signed } from "./labels";
import type { CombatOutcome, CombatSummaryView, CombatView, HostView, PublicPlayerInfo } from "./types";

function nameOf(players: PublicPlayerInfo[], id: string | null): string {
  return players.find((p) => p.id === id)?.name ?? "?";
}

function PowerSide({ label, power, winning, tone }: { label: string; power: number; winning: boolean; tone: string }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col items-center rounded-[1.25rem] border-4 px-[0.5rem] py-[0.4rem] text-center",
        tone,
        winning ? "scale-105 bg-ink-2/85" : "opacity-80",
      )}
    >
      <span className="text-[1.05rem] font-bold leading-tight">{label}</span>
      <span className="text-[3.25rem] font-black leading-none tabular-nums">{power}</span>
    </div>
  );
}

function FleeStrip({ combat, players, event }: { combat: CombatView; players: PublicPlayerInfo[]; event: KeyedEvent | null }) {
  const next = combat.nextFlee;
  return (
    <div className="flex flex-wrap items-center justify-center gap-[0.75rem]">
      {combat.fleeRolls.map((roll, i) => (
        <div
          key={i}
          className={cn(
            "flex items-center gap-[0.5rem] rounded-[1rem] px-[0.8rem] py-[0.3rem] text-[1.3rem] font-black",
            roll.success ? "bg-emerald-300 text-emerald-950" : "bg-red-300 text-red-950",
          )}
        >
          <span aria-hidden className="text-[2.5rem] leading-none">
            {dieFace(roll.die)}
          </span>
          <span>
            {nameOf(players, roll.playerId)}: {roll.die}
            {roll.bonus !== 0 ? ` ${signed(roll.bonus)}` : ""} · {roll.success ? "escapou!" : "não escapou!"}
          </span>
        </div>
      ))}
      {next && (
        <div className="flex items-center gap-[0.5rem] rounded-[1rem] bg-ink-2/85 px-[0.8rem] py-[0.3rem] text-[1.3rem] font-black">
          <span
            key={event?.key ?? "d"}
            aria-hidden
            className="db-shake text-[2.8rem] leading-none"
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
  const waiting = players.filter((p) => !p.dead && p.id !== combat.fighterId && !combat.passed.includes(p.id) && !p.isBot);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[0.75rem]">
      <div className="text-center text-[1.75rem] font-black" aria-live="polite">
        {combat.winning ? (
          <span className="text-emerald-300"><Icon name="winning" /> Ganhando</span>
        ) : (
          <span className="text-red-300"><Icon name="losing" /> Perdendo</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-[0.5rem]">
        <PowerSide
          label={`Heróis: ${nameOf(players, combat.fighterId)}${combat.helperId ? ` + ${nameOf(players, combat.helperId)}` : ""}`}
          power={combat.playerPower}
          winning={combat.winning}
          tone="border-emerald-400 text-emerald-100"
        />
        <PowerSide
          label="Monstros"
          power={combat.monsterPower}
          winning={!combat.winning}
          tone="border-red-400 text-red-100"
        />
      </div>
      <div className="flex flex-wrap items-start justify-center gap-[0.75rem]">
        {combat.monsters.map(({ card, modifiers, power }) => (
          <div key={card.id} className="db-flip flex flex-col items-center gap-[0.3rem]">
            <CardView card={card} size={combat.monsters.length > 1 ? "md" : "xl"} compact />
            <span className="rounded-full bg-red-200 px-[0.8rem] text-[1.25rem] font-black text-red-950">
              Poder {power}
              {card.kind === "monster" && (
                <>
                  {" · "}
                  <Icon name="chest" /> {monsterTreasures(card, modifiers)}
                </>
              )}
            </span>
            <div className="flex flex-wrap justify-center gap-[0.3rem]">
              {modifiers.map((m) => (
                <span key={m.id} className="rounded-full bg-amber-300 px-[0.6rem] text-[1.1rem] font-black text-amber-950">
                  <Icon name="sparkles" /> {m.name} {m.kind === "modifier" ? signed(m.value) : ""}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center justify-center gap-[0.4rem] text-center text-[1.1rem] font-bold">
        {combat.help && (
          <span className="rounded-full bg-sky-300 px-[0.9rem] py-[0.2rem] text-sky-950">
            <Icon name="handshake" /> {nameOf(players, combat.help.helperId)}{" "}
            {combat.help.status === "pending" ? "foi convidado" : combat.help.status === "countered" ? "pede" : "ajuda"}
            {combat.help.status === "countered" ? " " : " por "}
            {combat.help.share} {combat.help.share === 1 ? "tesouro" : "tesouros"}
          </span>
        )}
        {!fleeing && waiting.length > 0 && (
          <span className="text-white/80">Faltam passar: {waiting.map((p) => p.name).join(", ")}</span>
        )}
        {!fleeing && waiting.length === 0 && <span className="text-white/80">Todos passaram</span>}
      </div>
      {(fleeing || combat.fleeRolls.length > 0) && <FleeStrip combat={combat} players={players} event={event} />}
    </div>
  );
}

export function DoorPanel({ view }: { view: HostView }) {
  const active = view.players.find((p) => p.id === view.activeId);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1rem] text-center">
      {view.doorCard ? (
        <div key={view.doorCard.id + view.turn} className="db-flip">
          <CardView card={view.doorCard} size="xl" />
        </div>
      ) : (
        <span aria-hidden className="text-[9rem] leading-none">
          <Icon name="doorGate" />
        </span>
      )}
      <p className="text-[1.75rem] font-black leading-tight text-pop-yellow">
        {view.phase === "door" && `${active?.name ?? "?"}, chute a porta!`}
        {view.phase === "trouble" && `${active?.name ?? "?"} procura encrenca ou saqueia a sala`}
        {view.phase === "charity" && `${active?.name ?? "?"} está com cartas demais: caridade!`}
        {view.phase === "setup" && "Todo mundo se equipando… (toque em Pronto no celular)"}
      </p>
      {view.phase === "setup" && (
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

const OUTCOME_LOOK: Record<CombatOutcome, { icon: IconName; tone: string }> = {
  won: { icon: "trophy", tone: "text-emerald-300" },
  escaped: { icon: "flask", tone: "text-sky-300" },
  fled: { icon: "run", tone: "text-amber-300" },
  caught: { icon: "zap", tone: "text-red-300" },
};

function outcomeText(summary: CombatSummaryView, players: PublicPlayerInfo[]): string {
  const who = nameOf(players, summary.fighterId);
  const helper = summary.helperId ? ` e ${nameOf(players, summary.helperId)}` : "";
  switch (summary.outcome) {
    case "won": {
      const levels = `${summary.levels} ${summary.levels === 1 ? "nível" : "níveis"}`;
      const treasures = `${summary.treasures} ${summary.treasures === 1 ? "tesouro" : "tesouros"}`;
      return `${who}${helper} venceu! +${levels} e ${treasures}`;
    }
    case "escaped":
      return `${who}${helper} fugiu sem nem rolar o dado`;
    case "fled":
      return `${who}${helper} conseguiu escapar`;
    case "caught":
      return `${who}${helper} não escapou e sofreu a Coisa Ruim`;
  }
}

/** Keeps the finished combat on the TV until the next card is drawn, so there is time to read it. */
export function ResultPanel({ view, summary }: { view: HostView; summary: CombatSummaryView }) {
  const look = OUTCOME_LOOK[summary.outcome];
  const active = view.players.find((p) => p.id === view.activeId);
  const next =
    view.phase === "door"
      ? `Próxima: vez de ${active?.name ?? "?"}`
      : view.phase === "charity"
        ? `${active?.name ?? "?"} está com cartas demais: caridade!`
        : "";
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1rem] text-center">
      <p className={cn("db-pop text-[1.75rem] font-black leading-tight", look.tone)} aria-live="polite">
        <Icon name={look.icon} /> {outcomeText(summary, view.players)}
      </p>
      <div className="flex flex-wrap items-start justify-center gap-[1rem]">
        {summary.monsters.map((card) => (
          <div key={card.id} className={cn("flex flex-col items-center gap-[0.3rem]", summary.outcome === "won" && "opacity-70")}>
            <CardView card={card} size={summary.monsters.length > 1 ? "md" : "xl"} compact />
          </div>
        ))}
      </div>
      <p className="text-[1.25rem] font-bold text-white/80">
        Heróis {summary.playerPower} × {summary.monsterPower} Monstros
      </p>
      {next && <p className="text-[1.4rem] font-black leading-tight text-pop-yellow">{next}</p>}
    </div>
  );
}
