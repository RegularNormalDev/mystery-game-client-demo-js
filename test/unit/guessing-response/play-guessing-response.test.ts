import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { AlwaysLowest } from "mystery-game-engine";

import { playGuessingResponse } from "../../../src/guessing-response/play-guessing-response.ts";
import { defaultOptions } from "../../../src/shared/command-line/arguments.ts";
import { stillAnimation } from "../../../src/shared/view/animation.ts";
import { PLAIN_MARKERS } from "../../../src/shared/view/markers.ts";
import { FakeTerminal } from "../../support/fake-terminal.ts";
import { makeContext } from "../../support/menu-session.ts";

const smallest = {
  global: 3,
  players: 2,
  "final-answer-set": 1,
  "player-set": 1,
};

describe("the view before the prompt of a practice", () => {
  test("where a user reads it is a box, with the guess to respond to", async () => {
    const terminal = new FakeTerminal(["", "skip"]);
    const context = {
      ...makeContext(AlwaysLowest, terminal),
      animation: stillAnimation(PLAIN_MARKERS),
    };
    await playGuessingResponse({ ...defaultOptions(), ...smallest }, context);
    const at = terminal.lines.findIndex((line) =>
      line.startsWith("┌─ Your view"),
    );
    assert.deepEqual(
      terminal.lines
        .slice(at + 1, at + 10)
        .map((line) => line.replaceAll("─", "").trimEnd()),
      [
        "│ Global Item Set  1 2 3",
        "│ Your Player Set  3",
        "│ Shown to you  nothing yet",
        "│",
        "│",
        "├ To respond",
        "│ Player 1 guesses",
        "│   1",
        "└",
      ],
    );
    assert.equal(
      terminal.lines.some((line) => line.startsWith("Global Item Set:")),
      false,
    );
  });

  test("a pipe keeps the lines scripts read", async () => {
    const terminal = new FakeTerminal(["skip"]);
    const context = makeContext(AlwaysLowest, terminal);
    await playGuessingResponse({ ...defaultOptions(), ...smallest }, context);
    assert.ok(terminal.lines.includes("Global Item Set: 1 2 3"));
    assert.ok(terminal.lines.includes("Shown to you: nothing yet"));
    assert.equal(
      terminal.lines.some((line) => line.includes("┌")),
      false,
    );
  });
});
