import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { frame } from "./art";
import { INN_NAMES, VILLAGE_NAME, travelerInfo } from "./config";
import { CoinIcon, INK, PAPER, SPACE_COLORS, SpaceScene, TravelerPiece, TravelerPortrait } from "./look";
import type { HostView, SeatInfo } from "./types";

function Choice({ seat, player }: { seat: SeatInfo; player: PublicPlayer | undefined }) {
  const traveler = travelerInfo(seat.travelerId ?? "");
  return (
    <li className="flex w-[18.6em] flex-col items-center gap-[0.8em] rounded-[1.4em] border-[0.5em] p-[1em] text-center" style={{ background: PAPER, color: INK, borderColor: player?.color ?? SPACE_COLORS.village }}>
      <p className="flex max-w-full items-center gap-[0.3em] text-[2.4em] leading-none">
        {player && <InlineAvatar player={player} className={cn(!player.connected && "opacity-40 grayscale")} />}
        <span className="truncate">{player?.name ?? "Saiu"}</span>
      </p>
      {traveler ? (
        <>
          <TravelerPortrait travelerId={traveler.id} className="size-[11em] animate-pop-in" />
          <p className="text-[2.6em] leading-none">{traveler.name}</p>
          <p className="text-[1.8em] leading-none" style={{ color: SPACE_COLORS.inn }}>
            {traveler.role}
          </p>
          <p className="text-balance text-[1.75em] leading-tight">{traveler.text}</p>
          <p className="mt-auto flex items-center gap-[0.2em] text-[2.4em] leading-none">
            <CoinIcon /> {traveler.coins}
          </p>
        </>
      ) : (
        <>
          <div className="grid size-[11em] place-items-center rounded-[1em] border-[0.25em] border-dashed" style={{ borderColor: INK }}>
            <TravelerPiece color={player?.color ?? SPACE_COLORS.village} className="h-[8em] animate-pulse" />
          </div>
          <p className="text-[2.4em]">escolhendo...</p>
        </>
      )}
    </li>
  );
}

export function Pick({ view, playerOf }: { view: HostView; playerOf: (id: string) => PublicPlayer | undefined }) {
  return (
    <div className="flex h-full flex-col gap-[1.2em]">
      <header className="flex h-[13.5em] gap-[0.8em]">
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-[0.6em] px-[2.6em]" style={{ ...frame("sign", "2.6em"), color: PAPER }}>
          <h1 className="title-pop text-[3em]">Andarilhos</h1>
          <p className="text-[1.8em] leading-none">
            De {VILLAGE_NAME} até o {INN_NAMES[INN_NAMES.length - 1]}. Escolha no celular quem vai fazer a viagem.
          </p>
        </div>
        {(["village", "mountain", "sea"] as const).map((kind) => (
          <SpaceScene key={kind} kind={kind} className="h-full w-[20em] shrink-0 rounded-[1.2em]" />
        ))}
      </header>
      <ul className="flex flex-1 items-stretch justify-center gap-[1em]">
        {view.seats.map((seat) => (
          <Choice key={seat.playerId} seat={seat} player={playerOf(seat.playerId)} />
        ))}
      </ul>
    </div>
  );
}
