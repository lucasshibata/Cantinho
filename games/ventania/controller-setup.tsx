"use client";

import { useState } from "react";
import { edgeName, isleName } from "./controller-labels";
import { MiniMap, TargetList } from "./controller-map";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint, Screen, Title } from "./controller-ui";
import { BundleLine, Paper, ResourceIcon } from "./look";
import { ReadyFooter } from "./controller-ready";
import { RESOURCE_NAME, SECTOR_NAME } from "./texts";
import { RESOURCES } from "./types";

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
              {line}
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

export function Placement({ view, me, players, colors, sender }: PhaseProps) {
  const [nodeId, setNode] = useState<string | null>(null);
  const [edgeId, setEdge] = useState<string | null>(null);
  const options = view.mine?.placement;
  const name = players.find((p) => p.id === view.placement?.playerId)?.name ?? "";

  if (!options) {
    return (
      <Screen>
        <Title>{view.placement?.playerId === me.id ? T.yourTurn : T.turnOf(name)}</Title>
        <Hint>{T.lookAtTv}</Hint>
        <MiniMap view={view} colors={colors} focus={{}} initialZoom={0} />
      </Screen>
    );
  }

  // A choice that the server no longer offers does not count.
  const node = options.find((o) => o.nodeId === nodeId) ?? null;
  const edge = node && edgeId && node.edgeIds.includes(edgeId) ? edgeId : null;
  const pickNode = (id: string | null) => {
    setNode(id);
    setEdge(null);
  };

  return (
    <Screen
      footer={
        <Action
          disabled={!node || !edge || sender.locked}
          onClick={() =>
            node && edge && sender.send({ type: "place", nodeId: node.nodeId, edgeId: edge })
          }
        >
          {T.placeButton}
        </Action>
      }
    >
      <Title>
        {T.yourTurn} {!node ? T.placeIsle : !edge ? T.placeEdge : T.placeConfirm}
      </Title>
      <MiniMap
        view={view}
        colors={colors}
        focus={node ? { edges: node.edgeIds } : { nodes: options.map((o) => o.nodeId) }}
        validNodes={node ? [node.nodeId] : options.map((o) => o.nodeId)}
        validEdges={node?.edgeIds ?? []}
        selectedNode={node?.nodeId ?? null}
        selectedEdge={edge}
        onNode={pickNode}
        onEdge={setEdge}
      />
      {node && (
        <>
          <Hint>
            {isleName(node.nodeId, view.isles)}{" "}
            <ResourceIcon resource={view.isles[node.nodeId] ?? "cloth"} />
          </Hint>
          <TargetList
            items={node.edgeIds.map((id) => ({ id, label: edgeName(id, view.isles) }))}
            selected={edge}
            onPick={setEdge}
          />
          <Action tone="quiet" onClick={() => pickNode(null)}>
            {T.changeIsle}
          </Action>
        </>
      )}
      {view.placement && (
        <Hint className="text-white/85">{T.turnsLeft(view.placement.turnsLeft)}</Hint>
      )}
    </Screen>
  );
}

export function Wind({ view, me, players, sender }: PhaseProps) {
  const mine = view.mine;
  const waiting = view.choosingIds
    .filter((id) => id !== me.id)
    .map((id) => players.find((p) => p.id === id)?.name)
    .filter(Boolean)
    .join(", ");

  return (
    <Screen>
      {view.wind && (
        <div className="grid grid-cols-2 gap-2 text-center font-black">
          <p className="rounded-xl bg-[#1f5f8b] px-2 py-2 leading-tight">
            <span className="block text-xs uppercase">{T.strongWind}</span>
            <span className="text-xl">{SECTOR_NAME[view.wind.strong]}</span>
          </p>
          <p className="rounded-xl bg-[#5d4d99] px-2 py-2 leading-tight">
            <span className="block text-xs uppercase">{T.breeze}</span>
            <span className="text-xl">{SECTOR_NAME[view.wind.breeze]}</span>
          </p>
        </div>
      )}
      {mine?.gains && (
        <Paper className="vt-in flex shrink-0 flex-col items-center p-2">
          <p className="text-sm font-black uppercase">{T.yourGains}</p>
          <BundleLine
            value={mine.gains}
            empty={T.nothingGained}
            className="justify-center text-3xl"
          />
        </Paper>
      )}
      {mine?.mustChoose && (
        <>
          <Title>{T.chooseResource}</Title>
          <div className="grid grid-cols-2 gap-2">
            {RESOURCES.map((r, i) => (
              <Action
                key={r}
                disabled={sender.locked}
                className={`flex min-h-12! items-center justify-center gap-2 text-lg! ${i === 4 ? "col-span-2" : ""} bg-[#fff3dc]!`}
                onClick={() => sender.send({ type: "choose_resource", resource: r })}
              >
                <ResourceIcon resource={r} className="h-8! w-8!" /> {RESOURCE_NAME[r]}
              </Action>
            ))}
          </div>
        </>
      )}
      {waiting && <Hint>{T.waitingChoice(waiting)}</Hint>}
      {!mine?.mustChoose && <Hint className="text-white/85">{T.lookAtTv}</Hint>}
    </Screen>
  );
}
