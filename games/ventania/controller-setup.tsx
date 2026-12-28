"use client";

import { TURN_CHOICES } from "./constants";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, Screen, Title } from "./controller-ui";
import { Paper } from "./look";
import { timeLabel } from "./texts";

/** Before the match: the VIP chooses the time of the turns and starts, the others watch. */
export function Setup({ view, me, players, sender, onRules }: PhaseProps) {
  const leads = view.leaderId === me.id;
  return (
    <Screen
      footer={
        leads ? (
          <Action disabled={sender.locked} onClick={() => sender.send({ type: "start" })}>
            {T.start}
          </Action>
        ) : (
          <Hint>{T.waitingStart(nameOf(players, view.leaderId))}</Hint>
        )
      }
    >
      <Title>{T.timeTitle}</Title>
      <Paper className="flex shrink-0 flex-col gap-2 p-4">
        {TURN_CHOICES.map((seconds) => {
          const selected = view.turnSeconds === seconds;
          return (
            <Choice
              key={String(seconds)}
              selected={selected}
              disabled={!leads && !selected}
              className="text-lg"
              onClick={() => {
                if (leads && !selected) sender.send({ type: "set_time", turnSeconds: seconds });
              }}
            >
              {timeLabel(seconds)}
            </Choice>
          );
        })}
        <Hint>{view.turnSeconds === null ? T.noLimitHint : T.limitHint}</Hint>
      </Paper>
      <Action tone="quiet" className="shrink-0" onClick={onRules}>
        {T.rules}
      </Action>
    </Screen>
  );
}
