"use client";

import { useEffect, useRef, useState } from "react";
import type { ControllerViewProps } from "@party-games/game-sdk";
import { BigButton, Icon, InlineAvatar, cn, type IconName, playCue, useEventSound } from "@party-games/ui";
import { DungeonStyles, RollingDie, toKeyedEvent } from "./anim";
import { CardChip, RequirementNamesContext } from "./card-view";
import { Charity } from "./controller-charity";
import { CombatSummary, HelpCounterModal, HelpRequestModal, HelpSheet } from "./controller-combat";
import { HandTab } from "./controller-hand";
import { SellTab } from "./controller-sell";
import { EquipTab, LogTab } from "./controller-tabs";
import { TradeTab } from "./controller-trade";
import { PHASE_LABEL } from "./labels";
import type { Input, PlayerView } from "./types";

type Tab = "hand" | "equip" | "sell" | "trade" | "log";

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "hand", label: "Mão", icon: "cards" },
  { id: "equip", label: "Equip.", icon: "armor" },
  { id: "sell", label: "Vender", icon: "coins" },
  { id: "trade", label: "Trocas", icon: "handshake" },
  { id: "log", label: "Log", icon: "scroll" },
];

function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

function Centered({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <div className="text-7xl">
        <Icon name={icon} />
      </div>
      <p className="text-2xl font-black">{title}</p>
      {text && <p className="text-lg text-white/75">{text}</p>}
    </div>
  );
}

function ActionBar({ view, send, onAskHelp }: { view: PlayerView; send(input: Input): void; onAskHelp(): void }) {
  // The fighter's "pass" closes the window for them: on the phone it reads as ending the turn.
  const fighting = view.combat?.fighterId === view.meId;
  const items: { show: boolean; label: string; aria: string; variant?: "primary" | "secondary" | "danger"; run(): void }[] = [
    { show: view.canReady, label: "Pronto!", aria: "Estou pronto", run: () => send({ type: "ready" }) },
    { show: view.canKickDoor, label: "Chutar a porta!", aria: "Chutar a porta", run: () => send({ type: "kick_door" }) },
    { show: view.canLoot, label: "Saquear a sala", aria: "Saquear a sala", run: () => send({ type: "loot" }) },
    { show: view.canRollFlee, label: "Rolar para fugir", aria: "Rolar o dado para fugir", variant: "danger", run: () => send({ type: "roll_flee" }) },
    { show: view.canAskHelp, label: "Pedir ajuda", aria: "Pedir ajuda", variant: "secondary", run: onAskHelp },
    {
      show: view.canPass,
      label: fighting ? "Encerrar turno" : "Passar",
      aria: fighting ? "Encerrar turno e resolver a briga" : "Passar",
      variant: "secondary",
      run: () => send({ type: "pass" }),
    },
    { show: view.canEndTurn, label: "Encerrar turno", aria: "Encerrar turno", variant: "secondary", run: () => send({ type: "end_turn" }) },
  ];
  const visible = items.filter((i) => i.show);
  if (visible.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {visible.map((item) => (
        <BigButton key={item.label} variant={item.variant ?? "primary"} aria-label={item.aria} onClick={item.run}>
          {item.label}
        </BigButton>
      ))}
    </div>
  );
}

function Header({ view, me }: { view: PlayerView; me: ControllerViewProps<PlayerView, Input>["me"] }) {
  const mine = view.players.find((p) => p.id === view.meId);
  const active = view.players.find((p) => p.id === view.activeId);
  const myTurn = view.activeId === view.meId;
  return (
    <header className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3">
      <div className="flex items-center gap-3">
        <InlineAvatar player={me} className="text-3xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-black" style={{ color: me.color }}>
            {me.name}
          </span>
          <span className="block text-base font-bold text-white/85"><Icon name="swords" /> {mine?.power ?? 0} · <Icon name="cards" /> {mine?.handCount ?? 0}</span>
        </span>
        <span className="text-center">
          <span className="block text-base font-bold text-white/80">Nível</span>
          <span className="block rounded-xl bg-pop-yellow px-3 text-4xl font-black leading-tight text-slate-950" aria-label={`Nível ${mine?.level ?? 1}`}>
            {mine?.level ?? 1}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap gap-2 text-base">
        {mine?.classCard && <CardChip card={mine.classCard} />}
        {mine?.raceCard && <CardChip card={mine.raceCard} />}
        {mine?.dead && <span className="rounded-full bg-slate-300 px-3 font-black text-slate-900"><Icon name="deadly" /> Morto</span>}
      </div>
      {mine?.dead && view.phase !== "final" && (
        <p className="rounded-xl bg-slate-300 px-3 py-2 text-center text-base font-black text-slate-900" role="status">
          Você morreu e está fora até a próxima partida. Acompanhe pela TV.
        </p>
      )}
      <p className={cn("flex items-center justify-between text-lg font-black", myTurn ? "text-pop-yellow" : "text-white")} aria-live="polite">
        <span>
          {myTurn ? "Sua vez · " : active ? `Vez de ${active.name} · ` : ""}
          {PHASE_LABEL[view.phase]}
        </span>
      </p>
    </header>
  );
}

function FinalScreen({ view }: { view: PlayerView }) {
  const mine = view.ranking.find((r) => r.playerId === view.meId);
  const won = view.winnerId === view.meId;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="db-pop text-7xl"><Icon name={won ? "trophy" : "flag"} /></div>
      <p className="text-3xl font-black text-pop-yellow">{won ? "Você venceu!" : mine ? `${mine.rank}º lugar` : "Fim de jogo"}</p>
      <ol className="flex w-full flex-col gap-2 text-left">
        {view.ranking.map((r) => (
          <li key={r.playerId} className={cn("flex items-center gap-2 rounded-xl p-3 text-lg font-black", r.playerId === view.meId ? "bg-pop-yellow text-slate-950" : "bg-ink-2/85")}>
            <span>{r.rank}º</span>
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span>Nível {r.level}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function DungeonBrawlController(props: ControllerViewProps<PlayerView, Input>) {
  return (
    <RequirementNamesContext.Provider value={props.view.requirementNames}>
      <ControllerScreen {...props} />
    </RequirementNamesContext.Provider>
  );
}

function ControllerScreen({ view, me, sendInput, lastEvent }: ControllerViewProps<PlayerView, Input>) {
  const [tab, setTab] = useState<Tab>("hand");
  const [helpOpen, setHelpOpen] = useState(false);
  const [sellSeed, setSellSeed] = useState<string | null>(null);
  const lastKey = useRef<number | null>(null);
  const mine = view.players.find((p) => p.id === view.meId);

  useEffect(() => {
    const event = toKeyedEvent(lastEvent);
    if (!event || lastKey.current === event.key) return;
    lastKey.current = event.key;
    const e = event.event;
    if (e.type === "death" && e.playerId === me.id) vibrate([200, 80, 200]);
    else if (e.type === "level_changed" && e.playerId === me.id) vibrate(60);
    else if (e.type === "flee_roll" && e.playerId === me.id) vibrate(40);
  }, [lastEvent, me.id]);

  useEventSound(lastEvent, (raw) => {
    const e = toKeyedEvent({ key: 0, event: raw })?.event;
    if (!e) return null;
    if (e.type === "flee_roll" && e.playerId === me.id) return e.success ? "dice" : "wrong";
    if (e.type === "level_changed" && e.playerId === me.id) return "levelUp";
    if (e.type === "death" && e.playerId === me.id) return "death";
    if (e.type === "game_over") return e.winnerId === me.id ? "win" : "lose";
    return null;
  });
  // A soft bell when the turn becomes mine.
  const wasMyTurn = useRef(false);
  const myTurn = view.activeId === view.meId && view.phase !== "final";
  useEffect(() => {
    if (myTurn && !wasMyTurn.current) {
      playCue("turn");
      vibrate(80);
    }
    wasMyTurn.current = myTurn;
  }, [myTurn]);

  const event = toKeyedEvent(lastEvent);
  const myRoll = event && event.event.type === "flee_roll" && event.event.playerId === me.id ? event.event : null;

  if (!view.seated) {
    return <Centered icon="eye" title="Assistindo" text="Você entra na próxima partida." />;
  }
  if (view.phase === "final") {
    return (
      <div className="touch-manipulation min-h-0 w-full flex-1 overflow-y-auto" style={{ touchAction: "pan-y" }}>
        <DungeonStyles />
        <FinalScreen view={view} />
      </div>
    );
  }
  if (view.charityCount > 0) {
    return (
      <div className="touch-manipulation min-h-0 w-full flex-1 overflow-y-auto pb-4" style={{ touchAction: "pan-y" }}>
        <Charity view={view} send={sendInput} />
      </div>
    );
  }

  const sellFromHand = (cardId: string) => {
    setSellSeed(cardId);
    setTab("sell");
  };

  return (
    <div className="touch-manipulation min-h-0 w-full flex-1 overflow-y-auto pb-4" style={{ touchAction: "pan-y" }}>
      <div className="flex flex-col gap-3">
      <DungeonStyles />
      <Header view={view} me={me} />
      {view.autopilotNotice && (
        <p className="rounded-xl bg-sky-700 px-3 py-2 text-center text-sm font-black" role="status">
          <Icon name="robot" /> O piloto automático jogou por você enquanto você estava fora.
        </p>
      )}
      {myRoll && (
        <p className="text-center text-5xl" aria-live="assertive">
          <RollingDie key={event?.key} die={myRoll.die} className="inline-flex items-center gap-3">
            <span className="text-2xl font-black">{myRoll.success ? "Escapou!" : "Não deu!"}</span>
          </RollingDie>
        </p>
      )}
      <ActionBar view={view} send={sendInput} onAskHelp={() => setHelpOpen(true)} />
      {view.combat && <CombatSummary view={view} combat={view.combat} />}
      <nav role="tablist" aria-label="Seções" className="grid grid-cols-5 gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-label={t.label}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center rounded-xl text-base font-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
              tab === t.id ? "bg-violet-500 text-white" : "bg-ink-2/85 text-white/85",
            )}
          >
            <span className="relative">
              <Icon name={t.icon} />
              {t.id === "trade" && view.trades.incoming.length > 0 && (
                <span
                  aria-label={`${view.trades.incoming.length} proposta(s) recebida(s)`}
                  className="absolute -right-3 -top-2 min-w-5 rounded-full bg-pop-yellow px-1 text-xs font-black leading-5 text-slate-950"
                >
                  {view.trades.incoming.length}
                </span>
              )}
            </span>
            {t.label}
          </button>
        ))}
      </nav>
      <div role="tabpanel">
        {tab === "hand" && <HandTab view={view} send={sendInput} onSell={sellFromHand} />}
        {tab === "equip" && <EquipTab view={view} send={sendInput} onSell={sellFromHand} />}
        {tab === "sell" && (
          <SellTab key={sellSeed ?? "none"} view={view} send={sendInput} equipped={mine?.equipped ?? []} initial={sellSeed} />
        )}
        {tab === "trade" && <TradeTab view={view} send={sendInput} />}
        {tab === "log" && <LogTab view={view} />}
      </div>
      {helpOpen && view.canAskHelp && <HelpSheet view={view} send={sendInput} onClose={() => setHelpOpen(false)} />}
      <HelpRequestModal view={view} send={sendInput} />
      <HelpCounterModal view={view} send={sendInput} />
      </div>
    </div>
  );
}
