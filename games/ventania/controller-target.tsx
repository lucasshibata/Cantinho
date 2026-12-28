"use client";

import { useState } from "react";
import { isleLabel } from "./board-map";
import { sidesOfEdge, toggled } from "./controller-logic";
import { CrowdedLegend, MiniMap } from "./controller-map";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint, IsleChips, Screen, Title } from "./controller-ui";
import { mapOf } from "./map";
import { BUILD_NAME } from "./texts";
import type { BaseKind } from "./types";

export type MapKind = "bridge" | BaseKind;

interface Props extends PhaseProps {
  kind: MapKind;
  targets: readonly string[];
  onBack(): void;
}

/** Choosing on the map where to build. */
export function TargetPicker({ view, colors, sender, kind, targets, onBack }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && targets.includes(picked) ? picked : null;
  const isBridge = kind === "bridge";
  // Upgrades stay where they are: only bridges and new bases care about the distance.
  const crowded = isBridge || kind === "outpost" ? view.crowdedClouds : [];
  const pick = (id: string) => setPicked(toggled(selected, id));

  const confirm = () => {
    if (!selected) return;
    sender.send({
      type: "build",
      action: kind === "bridge" ? { kind, edgeId: selected } : { kind, cloudId: selected },
    });
    onBack();
  };

  const [a, b] = isBridge && selected ? sidesOfEdge(view.mapSize, selected) : [];

  return (
    <Screen
      footer={
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Action tone="quiet" onClick={onBack}>
            {T.back}
          </Action>
          <Action disabled={!selected || sender.locked} onClick={confirm}>
            {T.confirm}
          </Action>
        </div>
      }
    >
      <Title>{BUILD_NAME[kind]}</Title>
      {a && b ? (
        <Hint>{T.bridgeBetween(isleLabel(a, view.isles), isleLabel(b, view.isles))}</Hint>
      ) : !selected ? (
        <Hint>{T.pickOnMap}</Hint>
      ) : (
        <IsleChips ids={mapOf(view.mapSize).cloud(selected)?.isles ?? []} isles={view.isles} />
      )}
      <MiniMap
        view={view}
        colors={colors}
        crowdedClouds={crowded}
        focus={isBridge ? { edges: targets } : { clouds: targets }}
        {...(isBridge
          ? { validEdges: targets, selectedEdge: selected, onEdge: pick }
          : { validClouds: targets, selectedCloud: selected, onCloud: pick })}
      />
      <CrowdedLegend clouds={crowded} />
    </Screen>
  );
}
