"use client";

import { useState } from "react";
import {
  counterDraft,
  draftProblem,
  emptyDraft,
  normalizeDraft,
  type Draft,
} from "./controller-logic";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import type { Offer } from "./types";

/** The offer being written; it lives above the tabs, so switching them keeps it. */
export function useOfferDraft({ view, sender }: PhaseProps) {
  const [stored, setDraft] = useState<Draft>(emptyDraft);
  const trade = view.mine?.trade;
  const have = view.mine?.resources ?? emptyDraft().give;
  const draft = normalizeDraft(stored, trade?.partners ?? [], trade?.canOfferAll ?? false);
  const gone =
    draft.counterOf !== null && !trade?.incoming.some((i) => i.offer.id === draft.counterOf);
  const problem = gone ? T.offerGone : draftProblem(draft, have, trade?.offerBlocked ?? null);

  return {
    draft,
    setDraft,
    have,
    problem,
    reset: () => setDraft(emptyDraft()),
    counter: (offer: Offer) => setDraft(counterDraft(offer, have)),
    submit: () => {
      const { give, want, counterOf, toId } = draft;
      sender.send(
        counterOf
          ? { type: "counter_offer", offerId: counterOf, give, want }
          : { type: "create_offer", toId, give, want },
      );
      setDraft(emptyDraft());
    },
  };
}
