import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { PORTAL } from "./board";
import { ShipArt } from "./ship";
import { THEME } from "./theme";
import type { HostView } from "./types";

/** Final order, the same on the TV and on the phones (sizes follow the text around it). */
export function Ranking({ view, players, meId }: { view: HostView; players: readonly PublicPlayer[]; meId?: string }) {
  const rows = [...view.seats].sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  return (
    <ol className="flex w-full flex-col gap-[0.4em]">
      {rows.map((seat) => {
        const player = players.find((p) => p.id === seat.playerId);
        const home = seat.ships.filter((p) => p === PORTAL).length;
        return (
          <li
            key={seat.playerId}
            className={cn("flex items-center gap-[0.5em] rounded-[0.6em] border-[0.15em] bg-ink-2/90 px-[0.6em] py-[0.35em]", seat.removed && "opacity-60")}
            style={{ borderColor: THEME[seat.position].main }}
          >
            <span className="w-[1.6em] shrink-0 text-pop-yellow">{seat.place === null ? "–" : `${seat.place}º`}</span>
            <ShipArt position={seat.position} className="size-[1.6em] shrink-0" />
            {player && <InlineAvatar player={player} />}
            <span className="min-w-0 flex-1 truncate">{seat.playerId === meId ? "Você" : (player?.name ?? "Saiu da sala")}</span>
            <span className="shrink-0 text-[0.75em] text-white/90">
              {seat.removed ? "Fora da partida" : `${home} no Portal`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "Ana venceu!" */
export function winnerTitle(view: HostView, players: readonly PublicPlayer[], meId?: string): string {
  const winner = view.seats.find((s) => s.place === 1);
  if (winner?.playerId === meId && meId) return "Você venceu!";
  return `${players.find((p) => p.id === winner?.playerId)?.name ?? "Alguém"} venceu!`;
}
