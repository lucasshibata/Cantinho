"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { ART, frame, isLight, medalArt } from "./art";
import { Glyph, InfluenceCard, Mascot, Picture } from "./look";
import { CHARACTERS, type HostView, type SeatInfo } from "./types";

type ById = ReadonlyMap<string, PublicPlayer>;

const SCREEN = "flex h-full flex-col items-center justify-center gap-[1.6em] text-center";

function Face({ seat, byId, className }: { seat: SeatInfo; byId: ById; className?: string }) {
  const player = byId.get(seat.playerId);
  return player ? <InlineAvatar player={player} className={className} /> : <Icon name="exit" className={className} />;
}

const HOW_IT_WORKS = [
  "Cada um tem 2 influências secretas. Perdeu as duas, está fora.",
  "Declare qualquer personagem, tendo a carta ou não.",
  "Desconfiou? Conteste. Quem estiver errado perde uma influência.",
  "Vence quem sobrar por último.",
];

export function Setup({ view, byId }: { view: HostView; byId: ById }) {
  return (
    <div className={SCREEN}>
      <h2 className="title-pop text-[5em] leading-none">Porto Sino</h2>
      <Mascot pose="acena" className="absolute -bottom-[0.5em] left-0 h-[15em] w-[16.5em]" />
      <div className="flex gap-[1.2em]">
        {CHARACTERS.map((character) => (
          <InfluenceCard key={character} character={character} width="8.5em" />
        ))}
      </div>
      <ul className="flex max-w-[90em] flex-wrap justify-center gap-[1em]">
        {view.seats.map((seat) => (
          <li key={seat.playerId} className="flex w-[14em] items-center gap-[0.6em] px-[1em] py-[0.7em]" style={frame("plate", "1em")}>
            <Face seat={seat} byId={byId} className="text-[2.6em]" />
            <span className="min-w-0 flex-1 truncate text-left text-[1.8em]">{seat.name}</span>
          </li>
        ))}
      </ul>
      <dl className="flex gap-[1.5em]">
        {(
          [
            ["Tempo da vez", view.options.turnMs],
            ["Tempo para reagir", view.options.reactMs],
          ] as const
        ).map(([label, ms]) => (
          <div key={label} className="min-w-[18em] px-[1.6em] py-[0.6em]" style={frame("panel", "1.3em")}>
            <dt className="text-[1.5em] text-pop-cyan">{label}</dt>
            <dd className="text-[3em] leading-[1.15] tabular-nums">{Math.round(ms / 1000)} s</dd>
          </div>
        ))}
      </dl>
      <p className="text-[2.2em] leading-none text-pop-yellow">
        <Glyph src={ART.crown} /> {view.leaderName ?? "O líder"} está escolhendo os tempos</p>
      <ul className="px-[1.6em] py-[0.7em] text-[1.6em] leading-[1.3] text-ink" style={frame("paper", "1em")}>
        {HOW_IT_WORKS.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

export function Final({ view, byId }: { view: HostView; byId: ById }) {
  const ranking = [...view.seats].sort((a, b) => (a.place ?? Infinity) - (b.place ?? Infinity));
  const winner = view.seats.find((s) => s.playerId === view.winnerId);
  return (
    <div className={SCREEN}>
      <Mascot pose="campeao" className="absolute -bottom-[0.5em] left-0 h-[22em] w-[24em]" />
      {winner ? (
        <div className="flex animate-pop-in flex-col items-center gap-[1em]">
          <Picture src={ART.trophy} className="h-[9em]" />
          <h2 className="flex max-w-[90vw] items-center gap-[0.4em] text-[5em] leading-none">
            <Face seat={winner} byId={byId} /> {winner.name} venceu!
          </h2>
        </div>
      ) : (
        <h2 className="text-[5em] leading-none">Fim da partida</h2>
      )}
      <ol className="flex flex-col gap-[0.7em]">
        {ranking.map((seat) => {
          const look = seat.playerId === view.winnerId ? "yellow" : "plate";
          const medal = medalArt(seat.place);
          return (
          <li
            key={seat.playerId}
            className={cn(
              "flex w-[40em] items-center gap-[0.8em] px-[1.2em] py-[0.5em]",
              isLight(look) && "text-ink",
            )}
            style={frame(look, "1em")}
          >
            {medal ? <Picture src={medal} className="h-[3.4em] w-[2em]" /> : <span className="w-[2em]" />}
            <span className="w-[1.6em] text-[2em] tabular-nums">{seat.place ? `${seat.place}º` : ""}</span>
            <Face seat={seat} byId={byId} className="text-[2.4em]" />
            <span className="min-w-0 flex-1 truncate text-left text-[2em]">{seat.name}</span>
            {view.match > 1 && (
              <span className="text-[1.6em] tabular-nums">
                {seat.wins} {seat.wins === 1 ? "vitória" : "vitórias"}
              </span>
            )}
          </li>
          );
        })}
      </ol>
      <p className="text-[2em] text-pop-cyan">{view.leaderName ?? "O líder"} pode pedir revanche no celular</p>
    </div>
  );
}

export function Paused({ view }: { view: HostView }) {
  if (!view.paused) return null;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center rounded-[2em] bg-ink/75" role="status">
      <div className="flex animate-pop-in flex-col items-center gap-[1em] px-[6em] py-[3em] text-center" style={frame("panel", "2em")}>
        <Picture src={ART.hourglass} className="h-[10em]" />
        <p className="text-[4.5em] leading-none text-pop-yellow">Partida pausada</p>
        <p className="text-[2em]">{view.paused === "tv" ? "Reconectando a TV" : "O líder pausou o jogo"}</p>
      </div>
    </div>
  );
}
