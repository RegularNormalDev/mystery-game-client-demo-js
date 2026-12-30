import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { FinalAnswerAction, GuessAction } from "mystery-game-engine";

import { actionReader } from "../../../../src/shared/game/read-items.ts";

describe("actionReader", () => {
  test("reads its own word and the items, in any case", () => {
    assert.deepEqual(actionReader(GuessAction)("guess 1 2"), {
      kind: GuessAction,
      move: [1, 2],
    });
    assert.deepEqual(actionReader(FinalAnswerAction)("ANSWER 3, 4"), {
      kind: FinalAnswerAction,
      move: [3, 4],
    });
  });

  test("refuses the other action, bare items, and words for items", () => {
    const read = actionReader(GuessAction);
    assert.equal(read("answer 1 2"), null);
    assert.equal(read("1 2"), null);
    assert.equal(read("guess one"), null);
    assert.equal(read(""), null);
  });
});
