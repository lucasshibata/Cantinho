/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import { createTestRoom, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { PLACE_POINTS, READING_MS } from "./constants";
import game from "./server";
import { QUIZ_TEMPLATE } from "./template";
import type { Input, OptionIndex } from "./types";

describe("com o parser real", () => {
  it("joga o modelo de quiz inteiro, acertando tudo", () => {
    const room = createTestRoom(game, [makePlayer("a"), makePlayer("b")]);
    const tv = (input: Input) => game.onHostInput!(room, game.parseInput(input)!);
    game.onStart(room);
    tv({ type: "load", text: "isto não é um quiz" });
    expect(game.getHostView(room)).toMatchObject({ phase: "setup", quiz: null });
    tv({ type: "load", text: QUIZ_TEMPLATE });
    expect(game.getHostView(room)).toMatchObject({ errors: [], errorTotal: 0 });
    tv({ type: "start" });

    let played = 0;
    for (let guard = 0; guard < 100 && room.state.phase !== "final"; guard++) {
      if (room.state.phase === "reading") room.advance(READING_MS);
      else if (room.state.phase === "answering") {
        const view = game.getHostView(room);
        if (view.phase !== "answering") throw new Error("view");
        const { correct } = room.state.rounds[view.round - 1]!.questions[view.questionInRound - 1]!;
        game.onInput(room, room.players[0]!, {
          type: "answer",
          step: view.step,
          option: correct,
        });
        game.onInput(room, room.players[1]!, {
          type: "answer",
          step: view.step,
          option: ((correct + 1) % 4) as OptionIndex,
        });
        played++;
      } else tv({ type: "advance", step: room.state.step });
    }

    expect(game.getHostView(room)).toMatchObject({ phase: "final", questionsPlayed: played });
    expect(room.state.stats.a?.correct).toBe(played);
    tv({ type: "close" });
    expect(room.endedWith).toEqual({ a: PLACE_POINTS[0], b: 0 });
  });
});
