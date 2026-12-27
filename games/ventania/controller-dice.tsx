"use client";

import { Icon } from "@party-games/ui";
import { GUARDIAN_ROLL } from "./constants";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint, Screen, Title } from "./controller-ui";
import { BundleLine, Paper, SKY } from "./look";
import { GuardianIcon } from "./board-map";

export function Roll({ view, players, sender }: PhaseProps) {
  if (!view.mine?.canRoll) {
    return (
      <Screen>
        <Title>{T.turnOf(nameOf(players, view.activeId))}</Title>
        <Hint className="text-white/85">{T.lookAtTv}</Hint>
      </Screen>
    );
  }
  return (
    <Screen>
      <Title>{T.yourTurn}</Title>
      <Action
        className="flex min-h-48! flex-col items-center justify-center gap-2 text-3xl!"
        disabled={sender.locked}
        onClick={() => sender.send({ type: "roll" })}
      >
        <span className="text-7xl">
          <Icon name="dice" />
        </span>
        {T.roll}
      </Action>
    </Screen>
  );
}

/** Pips on a 3 x 3 grid, by face. */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function Die({ value }: { value: number }) {
  return (
    <svg viewBox="0 0 60 60" className="vt-in size-20" aria-hidden>
      <rect x="3" y="3" width="54" height="54" rx="12" fill={SKY.cream} />
      {(PIPS[value] ?? []).map((i) => (
        <circle
          key={i}
          cx={15 + (i % 3) * 15}
          cy={15 + Math.floor(i / 3) * 15}
          r="5.5"
          fill={SKY.ink}
        />
      ))}
    </svg>
  );
}

export function Dice({ view }: PhaseProps) {
  if (!view.dice) return <Screen>{null}</Screen>;
  const [a, b] = view.dice;
  const gains = view.mine?.gains;
  const seven = a + b === GUARDIAN_ROLL;
  return (
    <Screen>
      <div role="img" aria-label={T.dice(a, b)} className="flex justify-center gap-4 pt-2">
        <Die value={a} />
        <Die value={b} />
      </div>
      <p className="text-center text-6xl font-black tabular-nums">{a + b}</p>
      {seven ? (
        <p className="text-center text-xl font-black text-amber-300">
          <GuardianIcon className="h-16! w-20!" />
          <span className="block">{T.guardianWoke}</span>
        </p>
      ) : (
        gains && (
          <Paper className="vt-in flex shrink-0 flex-col items-center p-3">
            <p className="text-sm font-black uppercase">{T.yourGains}</p>
            <BundleLine value={gains} empty={T.nothingGained} className="justify-center text-3xl" />
          </Paper>
        )
      )}
    </Screen>
  );
}
