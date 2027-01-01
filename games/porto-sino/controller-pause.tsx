import { BigButton, Icon } from "@party-games/ui";
import type { Input, PlayerView } from "./types";

/** Leader's menu: pause or go on. */
export function LeaderMenu({ view, send, onClose }: { view: PlayerView; send: (input: Input) => void; onClose: () => void }) {
  const paused = view.paused === "leader";
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/80 p-4" onClick={onClose}>
      <div role="dialog" aria-label="Menu do líder" onClick={(e) => e.stopPropagation()} className="flex w-full max-w-xs flex-col gap-3 rounded-3xl bg-ink-2 p-4">
        <BigButton
          onClick={() => {
            send({ type: paused ? "resume" : "pause" });
            onClose();
          }}
        >
          {paused ? "Continuar" : "Pausar"}
        </BigButton>
        <BigButton variant="ghost" onClick={onClose}>
          Fechar
        </BigButton>
      </div>
    </div>
  );
}

/** Covers the play (not the top strip) while the match is stopped. */
export function PauseCover({ view, send }: { view: PlayerView; send: (input: Input) => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#0d2236] p-4 text-center">
      <Icon name="hourglass" className="text-6xl text-pop-yellow" />
      <p className="text-3xl leading-tight">
        {view.paused === "tv" ? "A TV caiu. Esperando ela voltar." : "Jogo pausado"}
      </p>
      {view.paused === "leader" &&
        (view.isLeader ? (
          <BigButton onClick={() => send({ type: "resume" })}>Continuar</BigButton>
        ) : (
          <p className="text-xl">{view.leaderName ?? "O líder"} vai continuar a partida.</p>
        ))}
    </div>
  );
}
