"use client";

import { Icon } from "@party-games/ui";
import { useState } from "react";
import { MiniMap } from "./controller-map";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, Screen, Title } from "./controller-ui";
import { SECTORS, getIsle, type Sector } from "./map";
import { SECTOR_NAME } from "./texts";

export function StormVote({ view, colors, sender }: PhaseProps) {
  const voted = view.mine?.vote ?? null;
  const [picked, setPicked] = useState<Sector | null>(null);
  const selected = picked ?? voted;
  const changing = selected !== null && selected !== voted;

  if (!view.mine) {
    return (
      <Screen>
        <Hint>{T.lookAtTv}</Hint>
      </Screen>
    );
  }
  return (
    <Screen
      footer={
        <Action
          tone={selected !== null && !changing ? "good" : "main"}
          disabled={!changing || sender.locked}
          onClick={() => selected !== null && sender.send({ type: "vote", sector: selected })}
        >
          {selected === null ? (
            T.pickVote
          ) : !changing ? (
            <>
              <Icon name="check" /> {T.voted(selected)}
            </>
          ) : voted === null ? (
            T.vote(selected)
          ) : (
            T.changeVote(selected)
          )}
        </Action>
      }
    >
      <Title>{T.voteTitle}</Title>
      <MiniMap
        view={view}
        colors={colors}
        focus={{}}
        initialZoom={0}
        validSectors={SECTORS}
        selectedSector={selected}
        onSector={setPicked}
      />
      <div className="grid grid-cols-2 gap-1.5">
        {SECTORS.map((s) => (
          <Choice key={s} selected={selected === s} onClick={() => setPicked(s)}>
            {SECTOR_NAME[s]}
          </Choice>
        ))}
      </div>
    </Screen>
  );
}

export function StormResult({ view, me, colors }: PhaseProps) {
  const storm = view.storm;
  if (!storm) {
    return (
      <Screen>
        <Hint>{T.lookAtTv}</Hint>
      </Screen>
    );
  }
  const mineThere = view.buildings.filter(
    (b) => b.playerId === me.id && getIsle(b.nodeId)?.sector === storm.sector,
  );
  return (
    <Screen>
      <Title>{T.stormAt(storm.sector)}</Title>
      <Hint>{T.stormRounds(storm.roundsLeft)}</Hint>
      {view.mine && <Hint className="text-amber-200">{T.stormYours(mineThere.length)}</Hint>}
      <MiniMap view={view} colors={colors} focus={{ sectors: [storm.sector] }} initialZoom={0} />
    </Screen>
  );
}
