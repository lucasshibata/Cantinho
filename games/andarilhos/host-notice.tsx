import { Icon } from "@party-games/ui";
import { INK, PAPER } from "./look";
import type { HostView } from "./types";

/** Somebody dropped, or is taking long: tells the table that the leader can unblock it. */
export function Notice({ view, nameOf }: { view: HostView; nameOf: (id: string) => string }) {
  const leader = view.leaderId ? nameOf(view.leaderId) : "a liderança da sala";
  if (view.absentId) {
    const name = nameOf(view.absentId);
    return (
      <p className="absolute top-[4em] left-1/2 z-30 w-max max-w-[90em] -translate-x-1/2 animate-pop-in rounded-full px-[1em] py-[0.25em] text-center text-[2.4em]" style={{ background: "#a5483a", color: PAPER }} role="status">
        <Icon name="plug" /> {name} caiu. {view.canAutoPlay ? `${leader} já pode jogar no lugar de ${name} pelo celular.` : "Esperando a volta."}
      </p>
    );
  }
  if (!view.canAutoPlay) return null;
  return (
    <p className="absolute bottom-[12.5em] right-[2em] z-30 rounded-full px-[0.8em] text-[1.6em] opacity-90" style={{ background: INK, color: PAPER }}>
      <Icon name="hourglass" /> Demorando? {leader} pode destravar pelo celular.
    </p>
  );
}
