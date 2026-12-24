"use client";

import { Icon } from "@party-games/ui";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint, Title, WARN } from "./controller-ui";
import { BundleLine, GuildEmblem, Paper } from "./look";
import type { Offer } from "./types";

interface Props extends PhaseProps {
  onCounter(offer: Offer): void;
}

function Who({ view, players, colors, id }: PhaseProps & { id: string }) {
  const seat = view.seats.find((s) => s.playerId === id);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <GuildEmblem guild={seat?.guild ?? 0} color={colors[id] ?? "#94a3b8"} />
      <span className="truncate">{players.find((p) => p.id === id)?.name}</span>
    </span>
  );
}

function Sides({ offer, mine }: { offer: Offer; mine: boolean }) {
  const rows = [
    [T.youGet, mine ? offer.want : offer.give],
    [T.youGive, mine ? offer.give : offer.want],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-2">
      {rows.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-[#2a1b3d]/8 px-2 py-1">
          <dt className="text-xs font-black uppercase">{label}</dt>
          <dd className="text-xl">
            <BundleLine value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Offers({ onCounter, ...props }: Props) {
  const { view, me, sender } = props;
  const fair = view.mine?.fair;
  if (!fair) return null;
  // Addressed to me first.
  const incoming = [...fair.incoming].sort(
    (a, b) => Number(b.offer.toId === me.id) - Number(a.offer.toId === me.id),
  );

  return (
    <>
      <Title>{T.incoming}</Title>
      {incoming.length === 0 && <Hint className="text-white/85">{T.noIncoming}</Hint>}
      {incoming.map(({ offer, blocked }) => (
        <Paper key={offer.id} className="flex flex-col gap-1.5 p-2">
          <div className="flex items-center justify-between gap-2 text-sm font-black">
            <Who {...props} id={offer.fromId} />
            {(offer.toId === me.id || offer.isCounter) && (
              <span className="shrink-0 rounded-full bg-[#5b3a78] px-2 py-0.5 text-xs text-white">
                {offer.isCounter ? T.counterTag : T.directed}
              </span>
            )}
          </div>
          <Sides offer={offer} mine={false} />
          {blocked && (
            <p className="text-sm font-black" style={{ color: WARN }}>
              <Icon name="warning" /> {blocked}
            </p>
          )}
          <Action
            tone="good"
            disabled={blocked !== null || sender.locked}
            onClick={() => sender.send({ type: "accept_offer", offerId: offer.id })}
          >
            <Icon name="check" /> {T.accept}
          </Action>
          <div className="grid grid-cols-2 gap-2">
            <Action tone="outline" onClick={() => onCounter(offer)}>
              {T.counter}
            </Action>
            <Action
              tone="outline"
              disabled={sender.locked}
              onClick={() => sender.send({ type: "refuse_offer", offerId: offer.id })}
            >
              {T.refuse}
            </Action>
          </div>
        </Paper>
      ))}

      <Title>{T.myOffers}</Title>
      {fair.myOffers.length === 0 && <Hint className="text-white/85">{T.noMine}</Hint>}
      {fair.myOffers.map((offer) => (
        <Paper key={offer.id} className="flex flex-col gap-1.5 p-2">
          <div className="flex items-center gap-1.5 text-sm font-black">
            {T.to}: {offer.toId ? <Who {...props} id={offer.toId} /> : T.everyone}
          </div>
          <Sides offer={offer} mine />
          <Action
            tone="outline"
            disabled={sender.locked}
            onClick={() => sender.send({ type: "cancel_offer", offerId: offer.id })}
          >
            <Icon name="close" /> {T.cancel}
          </Action>
        </Paper>
      ))}
    </>
  );
}
