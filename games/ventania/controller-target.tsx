"use client";

import { useState } from "react";
import { bridgeLine } from "./board-map";
import { edgeName, isleName } from "./controller-labels";
import { MiniMap, TargetList } from "./controller-map";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Screen, Title } from "./controller-ui";
import { getEdge } from "./map";
import { ACTION_NAME } from "./texts";
import type { PlannedAction } from "./types";

export type TargetKind = "bridge" | "workshop" | "atelier";

interface Props extends PhaseProps {
  kind: TargetKind;
  targets: readonly string[];
  onAdd(action: PlannedAction): void;
  onBack(): void;
}

/** Dashed rope for a bridge that is only planned. */
function PlannedBridges({ view, me }: PhaseProps) {
  return (
    <>
      {view.mine?.planning?.plan.map(({ action }) => {
        const edge = action.kind === "bridge" ? getEdge(action.edgeId) : undefined;
        if (!edge) return null;
        const [p, q] = bridgeLine(edge.a, edge.b, 0, 1);
        return (
          <line
            key={edge.id}
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke={me.color}
            strokeWidth={14}
            strokeDasharray="18 12"
          />
        );
      })}
    </>
  );
}

export function TargetPicker(props: Props) {
  const { view, colors, kind, targets, sender, onAdd, onBack } = props;
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked && targets.includes(picked) ? picked : null;
  const isBridge = kind === "bridge";
  const action = (id: string): PlannedAction =>
    kind === "bridge" ? { kind, edgeId: id } : { kind, nodeId: id };

  return (
    <Screen
      footer={
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Action tone="quiet" onClick={onBack}>
            {T.back}
          </Action>
          <Action
            disabled={!selected || sender.locked}
            onClick={() => selected && onAdd(action(selected))}
          >
            {T.add}
          </Action>
        </div>
      }
    >
      <Title>
        {ACTION_NAME[kind]}: {T.pickTarget}
      </Title>
      <MiniMap
        view={view}
        colors={colors}
        focus={isBridge ? { edges: targets } : { nodes: targets }}
        {...(isBridge
          ? { validEdges: targets, selectedEdge: selected, onEdge: setPicked }
          : { validNodes: targets, selectedNode: selected, onNode: setPicked })}
      >
        <PlannedBridges {...props} />
      </MiniMap>
      <TargetList
        items={targets.map((id) => ({
          id,
          label: isBridge ? edgeName(id, view.isles) : isleName(id, view.isles),
        }))}
        selected={selected}
        onPick={setPicked}
      />
    </Screen>
  );
}
