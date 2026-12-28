"use client";

import { useState } from "react";
import { GuardianIcon } from "./board-map";
import { total, bundle } from "./bundle";
import { chosenVictim, stepTribute, toggled } from "./controller-logic";
import { MiniMap } from "./controller-map";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, IsleChips, Screen, Title, Who } from "./controller-ui";
import { Paper, ResourceIcon } from "./look";
import { RESOURCE_NAME } from "./texts";
import { RESOURCES, type Bundle } from "./types";

const STEP =
  "flex size-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-lg bg-[#5b3a78] text-2xl font-black text-white disabled:opacity-25";

export function Tribute(props: PhaseProps) {
  const { view, sender } = props;
  const [picked, setPicked] = useState<Bundle>(() => bundle());
  const mine = view.mine;
  const due = mine?.tribute ?? 0;

  if (!mine || due === 0) {
    return (
      <Screen>
        <GuardianIcon pose="tribute" className="mx-auto size-32!" />
        <Title>{T.stillPaying}</Title>
        <ul className="flex flex-col gap-1.5">
          {view.tribute.map(({ playerId, count }) => (
            <li key={playerId}>
              <Paper className="flex items-center justify-between gap-2 px-3 py-2 font-black">
                <Who {...props} id={playerId} />
                <span className="shrink-0">{T.owes(count)}</span>
              </Paper>
            </li>
          ))}
        </ul>
      </Screen>
    );
  }

  const count = total(picked);
  const step = (r: (typeof RESOURCES)[number], delta: 1 | -1) =>
    setPicked(stepTribute(picked, r, delta, mine.resources, due));

  return (
    <Screen
      footer={
        <div className="flex flex-col gap-1">
          <Hint>{T.chosen(count, due)}</Hint>
          <Action
            disabled={count !== due || sender.locked}
            onClick={() => sender.send({ type: "pay_tribute", give: picked })}
          >
            {T.pay}
          </Action>
        </div>
      }
    >
      <Title>{T.payTitle(due)}</Title>
      {RESOURCES.map((r) => (
        <Paper key={r} className="flex shrink-0 items-center gap-2 py-1.5 pr-2.5 pl-3">
          <ResourceIcon resource={r} className="h-8! w-8!" />
          <span className="min-w-0 flex-1 font-black leading-tight">
            <span className="block truncate">{RESOURCE_NAME[r]}</span>
            <span className="block text-xs font-bold">{T.youHave(mine.resources[r])}</span>
          </span>
          <button
            type="button"
            className={STEP}
            aria-label={T.removeOne(T.tribute, r)}
            disabled={picked[r] === 0}
            onClick={() => step(r, -1)}
          >
            −
          </button>
          <span className="w-7 text-center text-xl font-black tabular-nums">{picked[r]}</span>
          <button
            type="button"
            className={STEP}
            aria-label={T.addOne(T.tribute, r)}
            disabled={count >= due || picked[r] >= mine.resources[r]}
            onClick={() => step(r, 1)}
          >
            +
          </button>
        </Paper>
      ))}
    </Screen>
  );
}

export function Guardian(props: PhaseProps) {
  const { view, players, colors, sender } = props;
  const [isleId, setIsle] = useState<string | null>(null);
  const [victim, setVictim] = useState<string | null>(null);
  const options = view.mine?.guardian;

  if (!options) {
    return (
      <Screen>
        <Title>{T.guardianWait(nameOf(players, view.activeId))}</Title>
        <MiniMap view={view} colors={colors} focus={{}} initialZoom={0} />
      </Screen>
    );
  }

  const isle = options.find((o) => o.isleId === isleId) ?? null;
  const target = isle ? chosenVictim(isle.victims, victim) : null;
  const ready = isle !== null && (isle.victims.length === 0 || target !== null);

  return (
    <Screen
      footer={
        <Action
          disabled={!ready || sender.locked}
          onClick={() =>
            isle && sender.send({ type: "move_guardian", isleId: isle.isleId, victimId: target })
          }
        >
          {T.moveGuardian}
        </Action>
      }
    >
      <Hint>{T.pickIsle}</Hint>
      <MiniMap
        view={view}
        colors={colors}
        focus={{}}
        initialZoom={0}
        validIsles={options.map((o) => o.isleId)}
        selectedIsle={isle?.isleId ?? null}
        onIsle={(id) => {
          setIsle(toggled(isle?.isleId ?? null, id));
          setVictim(null);
        }}
      />
      {isle && (
        <>
          <IsleChips ids={[isle.isleId]} isles={view.isles} />
          {isle.victims.length === 0 ? (
            <Hint>{T.noVictim}</Hint>
          ) : (
            <>
              <Title>
                <GuardianIcon pose="stealing" className="size-16!" /> {T.victim}
              </Title>
              {isle.victims.map((id) => (
                <Choice
                  key={id}
                  className="shrink-0 flex-row! justify-between! px-3!"
                  selected={target === id}
                  onClick={() => setVictim(id)}
                >
                  <Who {...props} id={id} />
                  <span className="shrink-0">
                    {T.resourceCount(view.seats.find((s) => s.playerId === id)?.resourceCount ?? 0)}
                  </span>
                </Choice>
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
