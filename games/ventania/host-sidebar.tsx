"use client";

import { Icon, InlineAvatar, cn, type IconName } from "@party-games/ui";
import { TARGET_PRESTIGE, TRIBUTE_ABOVE } from "./constants";
import { seatsInOrder } from "./host-logic";
import type { Who, WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { OBJECT_ART, orderArt } from "./art";
import { Art, BundleLine, GuildEmblem, Paper, SKY } from "./look";
import type { HostView, OrderSlot, SeatView } from "./types";

function OrderRow({ slot, who }: { slot: OrderSlot; who: WhoFn }) {
  const { card, deliveredBy } = slot;
  return (
    <Paper className="vt-card flex shrink-0 items-center gap-[0.6em] px-[0.6em] py-[0.25em]">
      <Art src={orderArt(card.id)} className="h-[3.6em] w-[3.6em]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.2em] font-black leading-tight">{card.name}</p>
        {deliveredBy ? (
          <p
            className="flex min-w-0 items-center gap-1 text-[1.15em] font-black"
            style={{ color: "#1f6b3a" }}
          >
            <Icon name="check" />
            <span className="truncate">{HOST.delivered(who(deliveredBy).name)}</span>
          </p>
        ) : (
          <BundleLine value={card.cost} className="text-[1.35em]" />
        )}
      </div>
      <span
        className="flex shrink-0 items-center gap-1 text-[1.8em] font-black"
        aria-label={`${card.prestige} ${HOST.prestige}`}
      >
        <Art src={OBJECT_ART.prestige} className="h-[1.1em] w-[1.1em]" />
        {card.prestige}
      </span>
    </Paper>
  );
}

function Stat({
  icon,
  art,
  value,
  label,
  warn = false,
}: {
  icon?: IconName;
  art?: string;
  value: number;
  label: string;
  warn?: boolean;
}) {
  return (
    <span
      className={cn("flex items-center gap-1 tabular-nums", warn && "rounded-full px-[0.5em]")}
      style={warn ? { background: "#b3261e", color: SKY.cream } : undefined}
      aria-label={`${value} ${label}`}
    >
      {icon && <Icon name={icon} />}
      {art && <Art src={art} className="h-[1.3em] w-[1.3em]" />}
      {value}
      {warn && <Icon name="warning" />}
    </span>
  );
}

function SeatRow({ seat, who, active }: { seat: SeatView; who: Who; active: boolean }) {
  const offline = who.player && !who.player.connected;
  const status = seat.removed ? HOST.left : offline ? HOST.offline : null;
  return (
    <li
      className={cn(
        "flex shrink-0 items-center gap-[0.5em] rounded-xl border-l-[0.6em] py-[0.15em] pl-[0.5em] pr-[0.7em]",
        seat.removed && "opacity-60",
        active && "ring-4 ring-amber-300",
      )}
      style={{ background: active ? "#ffe39a" : SKY.cream, color: SKY.ink, borderColor: who.color }}
      aria-current={active ? "true" : undefined}
    >
      <GuildEmblem guild={seat.guild} color={who.color} className="text-[1.5em]" />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1 text-[1.25em] font-black leading-tight">
          {who.player && <InlineAvatar player={who.player} />}
          <span className="truncate">{who.name}</span>
        </p>
        <div className="flex items-center gap-[0.8em] whitespace-nowrap text-[1.15em] font-bold leading-tight">
          <Stat
            icon="backpack"
            value={seat.resourceCount}
            label={HOST.legendResources}
            warn={seat.resourceCount > TRIBUTE_ABOVE}
          />
          <Stat
            art={OBJECT_ART.invention}
            value={seat.inventionCount}
            label={HOST.legendInventions}
          />
          <Stat art={OBJECT_ART.order} value={seat.ordersDelivered} label={HOST.legendOrders} />
          {status && (
            <span
              className="flex min-w-0 items-center gap-1 rounded-full px-[0.5em]"
              style={{ background: "#b3261e", color: SKY.cream }}
            >
              <Icon name="plug" /> {status}
            </span>
          )}
        </div>
      </div>
      <p
        className="shrink-0 font-black tabular-nums"
        aria-label={`${seat.prestige} ${HOST.prestige}`}
      >
        <span className="text-[2.4em] leading-none">{seat.prestige}</span>
        <span className="text-[1.1em]">/{TARGET_PRESTIGE}</span>
      </p>
    </li>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[1.3em] font-black leading-tight text-white">{children}</h3>;
}

export function Sidebar({ view, who }: { view: HostView; who: WhoFn }) {
  return (
    <aside className="flex min-h-0 w-[26em] shrink-0 flex-col gap-[0.4em] overflow-hidden">
      <Heading>{HOST.orders}</Heading>
      {view.orders.map((slot) => (
        <OrderRow key={slot.card.id} slot={slot} who={who} />
      ))}
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-white">
        <Heading>{HOST.score}</Heading>
        <p className="flex gap-[0.7em] text-[1.05em]">
          <span>
            <Icon name="backpack" /> {HOST.legendResources}
          </span>
          <span>
            <Art src={OBJECT_ART.invention} className="h-[1.3em] w-[1.3em]" />{" "}
            {HOST.legendInventions}
          </span>
          <span>
            <Art src={OBJECT_ART.order} className="h-[1.3em] w-[1.3em]" /> {HOST.legendOrders}
          </span>
        </p>
      </div>
      <ul className="flex min-h-0 flex-col gap-[0.35em] p-[0.25em]">
        {seatsInOrder(view.seats, view.turnOrder).map((seat) => (
          <SeatRow
            key={seat.playerId}
            seat={seat}
            who={who(seat.playerId)}
            active={seat.playerId === view.activeId}
          />
        ))}
      </ul>
      <p className="text-[1.05em] text-white">
        <Icon name="warning" /> {HOST.atRisk}
      </p>
    </aside>
  );
}
