"use client";

import { Icon, InlineAvatar, cn, type IconName } from "@party-games/ui";
import { TARGET_PRESTIGE } from "./constants";
import type { Who, WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { BundleLine, GuildEmblem, Paper, SKY } from "./look";
import type { HostView, OrderSlot, SeatView } from "./types";

function OrderRow({ slot, who }: { slot: OrderSlot; who: WhoFn }) {
  const { card, deliveredBy } = slot;
  return (
    <Paper className="vt-card flex items-center gap-3 px-3 py-1">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.2rem] font-black leading-tight">{card.name}</p>
        {deliveredBy ? (
          <p
            className="flex min-w-0 items-center gap-1 text-[1.15rem] font-black"
            style={{ color: "#1f6b3a" }}
          >
            <Icon name="check" />
            <span className="truncate">{HOST.delivered(who(deliveredBy).name)}</span>
          </p>
        ) : (
          <BundleLine value={card.cost} className="text-[1.35rem]" />
        )}
      </div>
      <span
        className="flex shrink-0 items-center gap-1 text-[1.9rem] font-black"
        aria-label={`${card.prestige} ${HOST.prestige}`}
      >
        <Icon name="star" />
        {card.prestige}
      </span>
    </Paper>
  );
}

function Stat({ icon, value, label }: { icon: IconName; value: number; label: string }) {
  return (
    <span className="flex items-center gap-1 tabular-nums" aria-label={`${value} ${label}`}>
      <Icon name={icon} />
      {value}
    </span>
  );
}

function mark(view: HostView, seat: SeatView): string | null {
  if (!seat.ready) return null;
  if (view.phase === "storm_vote") return HOST.voted;
  return view.phase === "fair" || view.phase === "planning" ? HOST.ready : null;
}

function SeatRow({ view, seat, who }: { view: HostView; seat: SeatView; who: Who }) {
  const order = view.initiative.indexOf(seat.playerId);
  const offline = who.player && !who.player.connected;
  const status = seat.removed ? HOST.left : offline ? HOST.offline : mark(view, seat);
  return (
    <li
      className={cn(
        "flex min-h-0 items-center gap-2 rounded-xl border-l-[0.6rem] py-1 pl-2 pr-3",
        seat.removed && "opacity-60",
      )}
      style={{ background: SKY.cream, color: SKY.ink, borderColor: who.color }}
    >
      <span
        className="w-[1.8rem] shrink-0 text-center text-[1.2rem] font-black"
        aria-label={order < 0 ? undefined : HOST.initiative(order + 1)}
      >
        {order < 0 ? "–" : `${order + 1}º`}
      </span>
      <GuildEmblem guild={seat.guild} color={who.color} className="text-[1.35rem]" />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1 text-[1.25rem] font-black leading-tight">
          {who.player && <InlineAvatar player={who.player} />}
          <span className="truncate">{who.name}</span>
        </p>
        <p className="flex items-center gap-3 whitespace-nowrap text-[1.15rem] font-bold leading-tight">
          <Stat icon="backpack" value={seat.resourceCount} label={HOST.legendResources} />
          <Stat icon="magic" value={seat.inventionCount} label={HOST.legendInventions} />
          <Stat icon="scroll" value={seat.ordersDelivered} label={HOST.legendOrders} />
          {seat.bazaarLinked && <Icon name="flag" label={HOST.bazaar} />}
          {status && (
            <span
              className="flex min-w-0 items-center gap-1 rounded-full px-2 text-[1.1rem]"
              style={{
                background: seat.removed || offline ? "#b3261e" : "#1f6b3a",
                color: SKY.cream,
              }}
            >
              <Icon name={seat.removed || offline ? "plug" : "check"} /> {status}
            </span>
          )}
        </p>
      </div>
      <p
        className="shrink-0 font-black tabular-nums"
        aria-label={`${seat.prestige} ${HOST.prestige}`}
      >
        <span className="text-[2.4rem] leading-none">{seat.prestige}</span>
        <span className="text-[1.1rem]">/{TARGET_PRESTIGE}</span>
      </p>
    </li>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[1.3rem] font-black leading-tight text-white">{children}</h3>;
}

export function Sidebar({ view, who }: { view: HostView; who: WhoFn }) {
  return (
    <aside className="flex min-h-0 w-[27rem] shrink-0 flex-col gap-2 overflow-hidden">
      <Heading>{HOST.orders}</Heading>
      {view.orders.map((slot) => (
        <OrderRow key={slot.card.id} slot={slot} who={who} />
      ))}
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 text-white">
        <Heading>{HOST.score}</Heading>
        <p className="flex gap-3 text-[1.1rem]">
          <span>
            <Icon name="backpack" /> {HOST.legendResources}
          </span>
          <span>
            <Icon name="magic" /> {HOST.legendInventions}
          </span>
          <span>
            <Icon name="scroll" /> {HOST.legendOrders}
          </span>
        </p>
      </div>
      <ul className="flex min-h-0 flex-col gap-[0.35rem]">
        {view.seats.map((seat) => (
          <SeatRow key={seat.playerId} view={view} seat={seat} who={who(seat.playerId)} />
        ))}
      </ul>
    </aside>
  );
}
