import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  exampleItems,
  welcomeMystery,
  welcomePlayers,
} from "../../../../src/shared/game/introduction.ts";

const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 3,
  playerCount: 4,
  playerSetSize: 1,
  remainingItemSetSize: 3,
};

describe("the welcome", () => {
  test("the mystery says the sizes of the sets", () => {
    assert.equal(
      welcomeMystery(sizes),
      "A mystery hides in the Global Item Set of 10 items: 3 of them form the Final Answer Set, which nobody holds.",
    );
  });

  test("the Remaining Item Set is named only when it has items", () => {
    assert.equal(welcomePlayers(sizes).length, 2);
    const none = welcomePlayers({ ...sizes, remainingItemSetSize: 0 });
    assert.equal(none.length, 1);
    assert.match(none.join("\n"), /^4 players each hold/);
  });

  test("an example has as many items as a move needs, and at least one", () => {
    assert.equal(exampleItems(3), "1 2 3");
    assert.equal(exampleItems(0), "1");
  });
});
