"use client";

import { Icon } from "@party-games/ui";
import { useState } from "react";
import { isleLabel } from "./board-map";
import { isleAhead, toggled } from "./controller-logic";
import { MiniMap } from "./controller-map";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, IsleChips, Screen, Title } from "./controller-ui";
import { Paper } from "./look";
import { mapOf } from "./map";

function ReadyFooter({ view, sender }: PhaseProps) {
  const mine = view.mine;
  if (!mine) return null;
  const active = view.seats.filter((s) => !s.removed);
  return (
    <div className="flex flex-col gap-1">
      <Hint className="text-white/85">
        {T.readyCount(active.filter((s) => s.ready).length, active.length)}
      </Hint>
      <Action
        tone={mine.ready ? "good" : "main"}
        disabled={sender.locked}
        onClick={() => sender.send({ type: "ready", value: !mine.ready })}
      >
        {mine.ready && <Icon name="check" />} {mine.ready ? T.readyDone : T.ready}
      </Action>
    </div>
  );
}

export function Intro(props: PhaseProps) {
  return (
    <Screen footer={<ReadyFooter {...props} />}>
      <ol className="flex flex-col gap-2">
        {T.intro.map((line, i) => (
          <li key={line}>
            <Paper className="flex items-center gap-3 p-3 text-base font-bold leading-snug">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#5b3a78] text-lg font-black text-white">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">{line}</span>
            </Paper>
          </li>
        ))}
      </ol>
      <Action tone="quiet" onClick={props.onRules}>
        {T.rules}
      </Action>
    </Screen>
  );
}

export function Placement({ view, players, colors, sender }: PhaseProps) {
  const [cloudId, setCloud] = useState<string | null>(null);
  const [edgeId, setEdge] = useState<string | null>(null);
  const options = view.mine?.placement;
  const left = view.placementsLeft;
  const round = view.placementRound ?? 1;

  if (!options) {
    return (
      <Screen>
        <Title>{T.turnOf(nameOf(players, view.activeId))}</Title>
        <Hint>{T.placementRound[round]}</Hint>
        <MiniMap view={view} colors={colors} focus={{}} initialZoom={0} />
        {left !== null && <Hint className="text-white/85">{T.turnsLeft(left)}</Hint>}
      </Screen>
    );
  }

  // A choice that the server no longer offers does not count.
  const cloud = options.find((o) => o.cloudId === cloudId) ?? null;
  const edge = cloud && edgeId && cloud.edgeIds.includes(edgeId) ? edgeId : null;
  const pickCloud = (id: string | null) => {
    setCloud(id);
    setEdge(null);
  };
  const towards = (id: string) => {
    const isle = cloud && isleAhead(view.mapSize, cloud.cloudId, id);
    return isle ? T.towards(isleLabel(isle, view.isles)) : id;
  };

  return (
    <Screen
      footer={
        // Side by side, so that undoing is always on screen (the map fills the rest).
        <div className="grid grid-cols-2 gap-2">
          <Action tone="quiet" disabled={!cloud} onClick={() => pickCloud(null)}>
            {T.changeCloud}
          </Action>
          <Action
            disabled={!cloud || !edge || sender.locked}
            onClick={() =>
              cloud && edge && sender.send({ type: "place", cloudId: cloud.cloudId, edgeId: edge })
            }
          >
            {T.confirm}
          </Action>
        </div>
      }
    >
      <Title>{!cloud ? T.placeCloud[round] : !edge ? T.placeBridge : T.placeConfirm}</Title>
      {cloud && (
        <>
          <Hint className="text-white/85">{round === 2 ? T.secondGives : T.touches}</Hint>
          <IsleChips
            ids={mapOf(view.mapSize).cloud(cloud.cloudId)?.isles ?? []}
            isles={view.isles}
          />
        </>
      )}
      <MiniMap
        view={view}
        colors={colors}
        focus={cloud ? { clouds: [cloud.cloudId] } : {}}
        // Once a cloud is chosen the others would cover its bridges.
        validClouds={cloud ? [cloud.cloudId] : options.map((o) => o.cloudId)}
        validEdges={cloud?.edgeIds ?? []}
        selectedCloud={cloud?.cloudId ?? null}
        selectedEdge={edge}
        onCloud={(id) => pickCloud(toggled(cloud?.cloudId ?? null, id))}
        onEdge={(id) => setEdge(toggled(edge, id))}
      />
      {cloud && (
        <>
          <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-1.5">
            {cloud.edgeIds.map((id) => (
              <Choice key={id} selected={edge === id} onClick={() => setEdge(toggled(edge, id))}>
                {towards(id)}
              </Choice>
            ))}
          </div>
        </>
      )}
      {left !== null && <Hint className="text-white/85">{T.turnsLeft(left)}</Hint>}
    </Screen>
  );
}
