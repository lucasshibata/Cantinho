"use client";

import { ART } from "./art";
import { breakdown, ranking } from "./controller-logic";
import { Person, Points, Screen, CARD, type Players, nameIn } from "./controller-ui";
import { AwardMedal, Picture } from "./look";
import { AWARD_TEXTS, plural } from "./text";
import type { AwardStep, PlayerView } from "./types";

export function Awards({ award, meId, players }: { award: AwardStep | null; meId: string; players: Players }) {
  if (!award) return <Screen><p className="m-auto text-center text-3xl leading-tight">Olhe para a TV</p></Screen>;
  const { title, detail } = AWARD_TEXTS[award.id];
  const won = award.winners?.find((w) => w.playerId === meId);
  return (
    <Screen>
      <div className="m-auto flex w-full flex-col items-center gap-3 rounded-2xl p-4 text-center" style={{ background: CARD }} aria-live="polite">
        <p className="text-lg opacity-75 leading-tight">
          Prêmio {award.index + 1} de {award.total}
        </p>
        <h2 className="text-4xl leading-none">{title}</h2>
        <p className="text-xl leading-tight">{detail}</p>
        {award.winners === null ? (
          <>
            <Picture src={ART.lantern} className="h-28 animate-pulse object-contain" />
            <p className="text-3xl leading-tight">Olhe para a TV</p>
          </>
        ) : won ? (
          <>
            <AwardMedal award={award.id} className="text-[7rem]" />
            <p className="text-3xl leading-tight">É seu! +{plural(won.points, "ponto", "pontos")}</p>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 text-2xl leading-tight">
            {award.winners.length === 0 ? (
              <p>Ninguém levou.</p>
            ) : (
              <>
                <p>Desta vez foi para:</p>
                {award.winners.map((w) => (
                  <Person key={w.playerId} players={players} id={w.playerId} />
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </Screen>
  );
}

export function Final({ view, meId, players }: { view: PlayerView; meId: string; players: Players }) {
  const mine = view.seats.find((s) => s.playerId === meId);
  const rows = mine ? breakdown(mine) : [];
  return (
    <Screen>
      {mine && (
        <div className="shrink-0 rounded-2xl p-3 text-center" style={{ background: CARD }}>
          <p className="text-5xl leading-none">{mine.place ? `${mine.place}º lugar` : "Fim"}</p>
          <p className="text-2xl leading-tight">{plural(mine.points, "ponto", "pontos")}</p>
          {rows.length > 0 && (
            <dl className="mt-2 text-left text-xl leading-tight">
              {rows.map((row) => (
                <div key={row.label} className="flex justify-between gap-2">
                  <dt>{row.label}</dt>
                  <dd className="tabular-nums">{row.points}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
      <h2 className="text-2xl leading-tight">Classificação</h2>
      <ol className="flex flex-col gap-1">
        {ranking(view.seats).map((s) => (
          <li key={s.playerId} className="flex items-center gap-2 rounded-xl border-2 px-2 py-1 text-2xl leading-tight" style={{ background: CARD, borderColor: s.playerId === meId ? "currentColor" : "transparent" }}>
            <span className="w-8 shrink-0">{s.place ? `${s.place}º` : "-"}</span>
            <span className="min-w-0 flex-1">
              <Person players={players} id={s.playerId} meId={meId} />
            </span>
            <Points n={s.points} />
          </li>
        ))}
      </ol>
    </Screen>
  );
}

export function Spectator({ view, players }: { view: PlayerView; players: Players }) {
  const nameOf = nameIn(players);
  return (
    <Screen>
      <h2 className="text-3xl leading-tight">Você está assistindo</h2>
      {view.turnId && <p className="text-xl leading-tight">Vez de {nameOf(view.turnId)}</p>}
      <ul className="flex flex-col gap-1">
        {view.seats.map((s) => (
          <li key={s.playerId} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1 text-2xl leading-tight" style={{ background: CARD }}>
            <Person players={players} id={s.playerId} />
            <Points n={s.points} />
          </li>
        ))}
      </ul>
    </Screen>
  );
}
