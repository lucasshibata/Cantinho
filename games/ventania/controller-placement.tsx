"use client";

import { useState } from "react";
import { isleLabel } from "./board-map";
import { isleAhead, toggled } from "./controller-logic";
import { CrowdedLegend, MiniMap } from "./controller-map";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, IsleChips, Screen, Title } from "./controller-ui";
import { mapOf } from "./map";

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
        <MiniMap
          view={view}
          colors={colors}
          focus={{}}
          initialZoom={0}
          crowdedClouds={view.crowdedClouds}
        />
        <CrowdedLegend clouds={view.crowdedClouds} />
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
        crowdedClouds={view.crowdedClouds}
        selectedCloud={cloud?.cloudId ?? null}
        selectedEdge={edge}
        onCloud={(id) => pickCloud(toggled(cloud?.cloudId ?? null, id))}
        onEdge={(id) => setEdge(toggled(edge, id))}
      />
      <CrowdedLegend clouds={view.crowdedClouds} />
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
