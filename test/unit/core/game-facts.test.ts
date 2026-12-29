import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { secondsLeft, winnerOf } from "../../../src/core/game-facts.ts";

describe("secondsLeft", () => {
  test("rounds up, so 0 means that the time ended", () => {
    assert.equal(secondsLeft(100, 57.5), 43);
    assert.equal(secondsLeft(100, 99.9), 1);
    assert.equal(secondsLeft(100, 100), 0);
  });

  test("is never below 0", () => {
    assert.equal(secondsLeft(100, 130), 0);
  });
});

describe("winnerOf", () => {
  test("is null while nobody has won", () => {
    const players = [{ position: 1, status: "Active" as const }];
    assert.equal(winnerOf({ players, playedTurns: [] }), null);
  });
});
