import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GUESSING_RESPONSE_SCREEN } from "../../../src/guessing-response/guessing-response-screen.ts";
import {
  playFlow,
  startingValues,
} from "../../../src/shared/menu/flow-screen.ts";
import { FakeKeyTerminal } from "../../support/fake-key-terminal.ts";
import { makeContext } from "../../support/menu-session.ts";

describe("GUESSING_RESPONSE_SCREEN", () => {
  test("offers the settings of the guessing response flow", () => {
    assert.deepEqual(
      GUESSING_RESPONSE_SCREEN.fields.map(({ name }) => name),
      [
        "global",
        "players",
        "final-answer-set",
        "player-set",
        "position",
        "seed",
        "debug",
      ],
    );
  });

  test("plays a game from the menu with a seed", async () => {
    const terminal = new FakeKeyTerminal(["enter"], ["skip", "1"]);
    const values = {
      ...startingValues(GUESSING_RESPONSE_SCREEN.fields),
      seed: 7,
    };
    await playFlow(terminal, GUESSING_RESPONSE_SCREEN, values, {
      makeContext,
    });
    assert.ok(terminal.lines.some((line) => line.startsWith("Shown: ")));
    assert.ok(
      terminal.lines.includes(
        "Repeat: mystery play-guessing-response --global 10 --players 4 --final-answer-set 3 --player-set 1 --seed 7",
      ),
    );
  });
});
