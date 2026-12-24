"use client";

import { useState } from "react";
import { Bank } from "./controller-bank";
import { Inventions } from "./controller-inventions";
import { counterDraft, draftProblem, emptyDraft, type Draft } from "./controller-logic";
import { OfferForm } from "./controller-offer-form";
import { Offers } from "./controller-offers";
import type { PhaseProps } from "./controller-props";
import { ReadyFooter } from "./controller-ready";
import { T } from "./controller-texts";
import { Action, Hint, Screen } from "./controller-ui";
import type { Offer } from "./types";

const TABS = ["offers", "create", "bank", "inventions"] as const;
type Tab = (typeof TABS)[number];

export function Fair(props: PhaseProps) {
  const { view, me, sender } = props;
  const [tab, setTab] = useState<Tab>("offers");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const mine = view.mine;
  const fair = mine?.fair;
  if (!mine || !fair) return <Screen>{null}</Screen>;

  const directed = fair.incoming.filter((i) => i.offer.toId === me.id).length;
  const badge: Record<Tab, number> = {
    offers: directed,
    create: 0,
    bank: 0,
    inventions: mine.inventions.length,
  };
  const gone =
    draft.counterOf !== null && !fair.incoming.some((i) => i.offer.id === draft.counterOf);
  const problem = gone ? T.offerGone : draftProblem(draft, mine.resources, fair.offerBlocked);

  const counter = (offer: Offer) => {
    setDraft(counterDraft(offer, mine.resources));
    setTab("create");
  };
  const submit = () => {
    const { give, want, counterOf, toId } = draft;
    sender.send(
      counterOf
        ? { type: "counter_offer", offerId: counterOf, give, want }
        : { type: "create_offer", toId, give, want },
    );
    setDraft(emptyDraft());
    setTab("offers");
  };

  return (
    <>
      <div role="tablist" className="grid shrink-0 grid-cols-4 gap-1 px-1">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`relative min-h-11 touch-manipulation rounded-xl text-sm font-black ${
              tab === id ? "bg-[#fff3dc] text-[#2a1b3d]" : "bg-[#5b3a78] text-white"
            }`}
          >
            {T.tabs[id]}
            {badge[id] > 0 && (
              <span className="absolute -top-1 -right-0.5 min-w-5 rounded-full bg-rose-700 px-1 text-xs leading-5 text-white ring-2 ring-white">
                {badge[id]}
              </span>
            )}
          </button>
        ))}
      </div>
      <Screen
        footer={
          tab === "create" ? (
            <div className="flex flex-col gap-1">
              {problem && <Hint className="text-amber-200">{problem}</Hint>}
              <Action disabled={problem !== null || sender.locked} onClick={submit}>
                {draft.counterOf ? T.sendCounter : T.send}
              </Action>
            </div>
          ) : (
            <ReadyFooter {...props} />
          )
        }
      >
        {tab === "offers" && <Offers {...props} onCounter={counter} />}
        {tab === "create" && (
          <OfferForm
            {...props}
            draft={draft}
            have={mine.resources}
            onDraft={setDraft}
            onDrop={() => setDraft(emptyDraft())}
          />
        )}
        {tab === "bank" && <Bank {...props} />}
        {tab === "inventions" && <Inventions {...props} />}
      </Screen>
    </>
  );
}
