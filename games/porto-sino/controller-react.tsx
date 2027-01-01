"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { claimSentence, namer, waitingText, capitalize } from "./controller-logic";
import { useArmed } from "./controller-hooks";
import { History } from "./controller-table";
import { CHARACTER_THEME } from "./look";
import { CHARACTER_WITH_ARTICLE } from "./text";
import type { Input, PlayerView } from "./types";

const BIG = "min-h-12 w-full shrink-0 rounded-2xl px-3 py-1 text-2xl leading-tight disabled:opacity-50";

/** The open window: takes the whole action area. Same buttons whatever I hold. */
export function ReactPanel({ view, meId, locked, send }: { view: PlayerView; meId: string; locked: boolean; send: (input: Input) => void }) {
  const ready = useArmed();
  const react = view.react;
  if (!react || !view.action) return null;
  const tap = (input: Input) => () => ready() && send(input);
  return (
    <div className="flex shrink-0 flex-col gap-1.5">
      <p className="rounded-xl bg-[#123a55] px-3 py-2 text-center text-xl leading-tight" aria-live="assertive">
        {claimSentence(view.action, namer(view.seats, meId))}
      </p>
      {react.canChallenge && (
        <button type="button" disabled={locked} onClick={tap({ type: "challenge", seq: react.seq })} className={cn(BIG, "bg-rose-600")}>
          <Icon name="alert" /> Contestar
        </button>
      )}
      {react.blockWith.map((character) => (
        <button
          key={character}
          type="button"
          disabled={locked}
          onClick={tap({ type: "block", seq: react.seq, character })}
          className={BIG}
          style={{ background: CHARACTER_THEME[character].fill, color: CHARACTER_THEME[character].ink }}
        >
          <Icon name={CHARACTER_THEME[character].icon} /> Bloquear com {CHARACTER_WITH_ARTICLE[character]}
        </button>
      ))}
      <button type="button" disabled={locked} onClick={tap({ type: "pass", seq: react.seq })} className={cn(BIG, "bg-ink-3 ring-2 ring-inset ring-white/30")}>
        Deixar passar
      </button>
    </div>
  );
}

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="shrink-0 rounded-2xl bg-ink-2 px-3 py-4 text-center" role="status">
      <p className="text-2xl leading-tight text-pop-yellow">{title}</p>
      {children && <p className="mt-1 text-xl leading-tight">{children}</p>}
    </div>
  );
}

/** Everything in which there is nothing for me to tap. */
export function Watching({ view, meId }: { view: PlayerView; meId: string }) {
  const nameOf = namer(view.seats, meId);
  const { reveal, action } = view;

  if (view.phase === "reveal" && reveal) {
    const claimant = nameOf(reveal.claimantId);
    const card = CHARACTER_WITH_ARTICLE[reveal.character];
    if (reveal.honest === null) {
      return (
        <Notice title={capitalize(`${nameOf(reveal.challengerId)} contesta!`)}>
          <span className="animate-pulse">{capitalize(`${claimant} tem mesmo ${card}?`)}</span>
        </Notice>
      );
    }
    return (
      <Notice title={reveal.honest ? "Era verdade!" : "Era blefe!"}>
        {capitalize(reveal.honest ? `${claimant} tinha mesmo ${card}.` : `${claimant} não tinha ${card}.`)}
      </Notice>
    );
  }

  if (view.phase === "react" && action) {
    const { title, detail } = waitingText(view, meId);
    return (
      <Notice title={title}>
        {claimSentence(action, nameOf)}.{detail && <span className="block text-pop-yellow">{detail}</span>}
      </Notice>
    );
  }

  if (view.phase === "show") {
    return (
      <div className="shrink-0">
        <History log={view.log} nameOf={nameOf} limit={2} />
      </div>
    );
  }

  if (view.phase === "lose" && view.loss) {
    return <Notice title={capitalize(`${nameOf(view.loss.playerId)} escolhe a carta`)} />;
  }
  if (view.phase === "exchange") return <Notice title={capitalize(`${nameOf(view.turnId ?? "")} está trocando cartas`)} />;
  if (view.turnId === meId) return <Notice title="Sua vez" />;
  return <Notice title={view.turnId ? `Vez de ${nameOf(view.turnId)}` : "Aguarde"}>Acompanhe pela TV.</Notice>;
}
