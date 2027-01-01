import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { useState } from "react";
import { frame } from "./art";
import { ConfirmDialog } from "./controller-confirm";
import { chips } from "./format";
import type { Input, PlayerView } from "./types";

const ITEM = "min-h-13 w-full shrink-0 touch-manipulation px-3 py-2 text-xl leading-tight";

type Pending = { kind: "end" } | { kind: "remove"; playerId: string; name: string };

/** "Mesa": my seat in a cash game and, for the leader, pause, end and remove. */
export function TableMenu({
  view,
  meId,
  players,
  sendInput,
  onClose,
}: {
  view: PlayerView;
  meId: string;
  players: readonly PublicPlayer[];
  sendInput: (input: Input) => void;
  onClose: () => void;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const { me } = view;
  const cash = view.config.mode === "cash";
  const out = me !== null && (me.sitOutNext || me.status === "sitting_out");
  const others = view.seats.filter((s) => s.playerId !== meId);

  const confirm = () => {
    if (pending?.kind === "end") sendInput({ type: "end" });
    if (pending?.kind === "remove") sendInput({ type: "remove", playerId: pending.playerId });
    setPending(null);
  };

  return (
    <div role="dialog" aria-label="Mesa" className="fixed inset-0 z-40 flex touch-manipulation flex-col bg-ink-2 p-3">
      <div className="mb-2 flex shrink-0 items-center justify-between">
        <h2 className="text-3xl text-pop-yellow">Mesa</h2>
        <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-12 place-items-center text-3xl" style={frame("dark", "12px")}>
          <Icon name="close" />
        </button>
      </div>
      <div className="mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col gap-2 overflow-y-auto p-1">
        {cash && me && (
          <>
            <button type="button" className={ITEM} style={frame(out ? "green" : "dark")} onClick={() => sendInput({ type: out ? "sit_in" : "sit_out" })}>
              {out ? "Voltar a jogar" : "Sair da próxima mão"}
            </button>
            {me.canRebuy && (
              <button type="button" className={ITEM} style={frame("green")} onClick={() => sendInput({ type: "rebuy" })}>
                Recomprar até {chips(view.config.startingStack)}
              </button>
            )}
            {me.rebuyPending && <p className="text-center text-lg">Recompra pedida: vem na próxima mão.</p>}
          </>
        )}
        {view.isLeader && (
          <>
            <h3 className="mt-2 text-xl text-pop-yellow">Líder</h3>
            <button
              type="button"
              className={ITEM}
              style={frame("blue")}
              onClick={() => sendInput({ type: view.paused === "leader" ? "resume" : "pause" })}
            >
              {view.paused === "leader" ? "Continuar a partida" : "Pausar"}
            </button>
            <button
              type="button"
              aria-pressed={view.ending}
              className={cn(ITEM, view.ending && "text-ink")}
              style={frame(view.ending ? "turn" : "red")}
              // Giving up ending needs no question.
              onClick={() => (view.ending ? sendInput({ type: "end" }) : setPending({ kind: "end" }))}
            >
              {view.ending ? "Vai encerrar. Toque para continuar jogando" : "Encerrar depois desta mão"}
            </button>
            {others.length > 0 && <h3 className="mt-2 text-xl text-pop-yellow">Jogadores</h3>}
            <ul className="flex flex-col gap-1.5">
              {others.map((seat) => {
                const player = players.find((p) => p.id === seat.playerId);
                const name = player?.name ?? "Jogador";
                return (
                  <li key={seat.playerId} className="flex items-center gap-2 py-1 pl-3 pr-2" style={frame("plate", "12px")}>
                    {player && <InlineAvatar player={player} className="text-xl" />}
                    <span className="min-w-0 flex-1 truncate text-xl">{name}</span>
                    <span className="shrink-0 text-lg tabular-nums text-white/80">{chips(seat.stack)}</span>
                    <button
                      type="button"
                      onClick={() => setPending({ kind: "remove", playerId: seat.playerId, name })}
                      className="min-h-11 shrink-0 px-3 text-lg"
                      style={frame("red", "10px")}
                    >
                      Remover
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      {pending && (
        <ConfirmDialog
          text={
            pending.kind === "end"
              ? { title: "Encerrar a partida?", body: "Ela termina quando esta mão acabar.", confirm: "Encerrar" }
              : { title: `Remover ${pending.name}?`, body: "Quem sai não volta a esta partida.", confirm: "Remover" }
          }
          onConfirm={confirm}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}
