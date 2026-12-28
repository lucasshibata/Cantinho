"use client";

import { GUARDIAN_ROLL } from "./constants";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint, Screen, Title } from "./controller-ui";
import { BundleLine, Paper } from "./look";
import { GuardianIcon } from "./board-map";
import { Die, useThrownDice } from "./host-dice";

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
        <span className="flex gap-2 text-7xl">
          <Die value={5} />
          <Die value={2} />
        </span>
        {T.roll}
      </Action>
    </Screen>
  );
}

export function Dice({ view }: PhaseProps) {
  const { tray, flying } = useThrownDice(view.dice);
  if (!view.dice) return <Screen>{null}</Screen>;
  const [a, b] = view.dice;
  const gains = view.mine?.gains;
  const seven = a + b === GUARDIAN_ROLL;
  // The room below stays empty until the dice land.
  return (
    <Screen>
      <div role="img" aria-label={T.dice(a, b)}>
        {tray("gap-4 pt-2 text-[5rem]")}
      </div>
      <p className="text-center text-6xl font-black tabular-nums">{flying ? "\u00a0" : a + b}</p>
      {flying ? null : seven ? (
        <p className="text-center text-xl font-black text-amber-300">
          <GuardianIcon pose="roar" className="size-40!" />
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
