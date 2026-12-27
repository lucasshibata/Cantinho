"use client";

import { useState } from "react";
import { Bank } from "./controller-bank";
import { BuildList } from "./controller-build";
import { Inventions } from "./controller-inventions";
import { OfferForm } from "./controller-offer-form";
import { Incoming, MyOffers } from "./controller-offers";
import { nameOf, type PhaseProps } from "./controller-props";
import { TargetPicker, type MapKind } from "./controller-target";
import { T } from "./controller-texts";
import { useOfferDraft } from "./controller-trade";
import { Action, Hint, Screen, Segments, Title, useArmed } from "./controller-ui";
import type { Offer } from "./types";

const TABS = ["build", "trade", "inventions"] as const;
const TRADE_TABS = ["offers", "create", "bank"] as const;
type Tab = (typeof TABS)[number];
type TradeTab = (typeof TRADE_TABS)[number];

type OfferState = ReturnType<typeof useOfferDraft>;

function SendOffer({ offer, sender, onSent }: PhaseProps & { offer: OfferState; onSent(): void }) {
  return (
    <div className="flex flex-col gap-1">
      {offer.problem && <Hint className="text-amber-200">{offer.problem}</Hint>}
      <Action
        disabled={offer.problem !== null || sender.locked}
        onClick={() => {
          offer.submit();
          onSent();
        }}
      >
        {offer.draft.counterOf ? T.sendCounter : T.send}
      </Action>
    </div>
  );
}

function EndTurn({ sender }: PhaseProps) {
  const { armed, tap } = useArmed();
  return (
    <div className="shrink-0 px-1 pt-1 pb-1">
      <Action
        tone={armed ? "main" : "quiet"}
        disabled={sender.locked}
        onClick={() => tap("end", () => sender.send({ type: "end_turn" }))}
      >
        {armed ? T.endTurnAgain : T.endTurn}
      </Action>
    </div>
  );
}

/** My turn: build, trade and play inventions, in any order. */
function MyTurn(props: PhaseProps) {
  const { view } = props;
  const [tab, setTab] = useState<Tab>("build");
  const [tradeTab, setTradeTab] = useState<TradeTab>("offers");
  const [picking, setPicking] = useState<MapKind | null>(null);
  const offer = useOfferDraft(props);
  const incoming = view.mine?.trade?.incoming.length ?? 0;
  const target = view.mine?.build?.options.find((o) => o.kind === picking);

  if (picking && target && target.blocked === null && target.targets.length > 0) {
    return (
      <>
        <TargetPicker
          {...props}
          kind={picking}
          targets={target.targets}
          onBack={() => setPicking(null)}
        />
        <EndTurn {...props} />
      </>
    );
  }

  const counter = (value: Offer) => {
    offer.counter(value);
    setTradeTab("create");
  };

  return (
    <>
      <Segments<Tab>
        ids={TABS}
        labels={T.tabs}
        value={tab}
        badges={{ trade: incoming, inventions: view.mine?.inventions.length ?? 0 }}
        onChange={setTab}
      />
      {tab === "trade" && (
        <Segments<TradeTab>
          ids={TRADE_TABS}
          labels={T.tradeTabs}
          value={tradeTab}
          badges={{ offers: incoming }}
          onChange={setTradeTab}
        />
      )}
      {/* Each tab starts at its top and keeps its place while the server pushes views. */}
      <Screen
        key={`${tab}-${tradeTab}`}
        {...(tab === "trade" && tradeTab === "create"
          ? {
              footer: <SendOffer {...props} offer={offer} onSent={() => setTradeTab("offers")} />,
            }
          : {})}
      >
        {tab === "build" && <BuildList {...props} onPick={setPicking} />}
        {tab === "trade" && tradeTab === "offers" && (
          <>
            <Incoming {...props} onCounter={counter} />
            <MyOffers {...props} />
          </>
        )}
        {tab === "trade" && tradeTab === "create" && (
          <OfferForm
            {...props}
            draft={offer.draft}
            have={offer.have}
            onDraft={offer.setDraft}
            onDrop={offer.reset}
          />
        )}
        {tab === "trade" && tradeTab === "bank" && <Bank {...props} />}
        {tab === "inventions" && <Inventions {...props} />}
      </Screen>
      <EndTurn {...props} />
    </>
  );
}

/** Someone else's turn: answer offers, or offer something to whoever plays. */
function OtherTurn(props: PhaseProps) {
  const { view, players } = props;
  const [writing, setWriting] = useState(false);
  const offer = useOfferDraft(props);
  const trade = view.mine?.trade;
  const active = nameOf(players, view.activeId);
  const open = writing && (trade?.partners.length ?? 0) > 0;

  const counter = (value: Offer) => {
    offer.counter(value);
    setWriting(true);
  };
  const close = () => {
    offer.reset();
    setWriting(false);
  };

  if (!trade) {
    return (
      <Screen>
        <Title>{T.turnOf(active)}</Title>
        <Hint className="text-white/85">{T.lookAtTv}</Hint>
      </Screen>
    );
  }

  // The form takes the whole screen: the incoming offers come back when it closes.
  if (open) {
    return (
      <Screen
        footer={
          <div className="flex flex-col gap-1">
            <SendOffer {...props} offer={offer} onSent={() => setWriting(false)} />
            <Action tone="quiet" onClick={close}>
              {T.closeForm}
            </Action>
          </div>
        }
      >
        {!offer.draft.counterOf && <Title>{T.offerTo(active)}</Title>}
        <OfferForm
          {...props}
          draft={offer.draft}
          have={offer.have}
          onDraft={offer.setDraft}
          onDrop={close}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Incoming {...props} onCounter={counter} />
      {trade.partners.length > 0 && (
        <Action className="shrink-0 truncate" onClick={() => setWriting(true)}>
          {T.offerTo(active)}
        </Action>
      )}
      {trade.myOffers.length > 0 && <MyOffers {...props} />}
      <Title>{T.myInventions}</Title>
      <Inventions {...props} readOnly />
      <Hint className="text-white/85">{T.turnOf(active)}</Hint>
    </Screen>
  );
}

export function Turn(props: PhaseProps) {
  return props.view.mine?.build ? <MyTurn {...props} /> : <OtherTurn {...props} />;
}
