import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { gameBox } from "../../../../src/shared/menu/game-box.ts";

const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const base = { globalItems: ten, ownItems: [6, 1, 5] };

describe("gameBox", () => {
  test("pads every item to the widest one, so the columns line up", () => {
    const lines = gameBox({
      ...base,
      shown: [
        { position: 2, items: [10, 7, 8] },
        { position: 3, items: [3, 4] },
      ],
      asked: { position: 3, items: [3] },
    });
    assert.deepEqual(lines, [
      "┌─ Your view ────────────────────────────────────",
      "│ Global Item Set   1  2  3  4  5  6  7  8  9 10",
      "│ Your Player Set   6  1  5",
      "│ Shown to you",
      "│   Player 2  10 ·  7 ·  8",
      "│   Player 3   3 ·  4",
      "│",
      "│",
      "├─ To respond ───────────────────────────────────",
      "│ Player 3 guesses",
      "│    3",
      "└────────────────────────────────────────────────",
    ]);
  });

  test("with items below 10 nothing is padded", () => {
    const lines = gameBox({
      globalItems: ten.slice(0, 9),
      ownItems: [6, 1, 5],
      shown: [{ position: 2, items: [7, 8] }],
      asked: null,
    });
    assert.deepEqual(lines.slice(1, 5), [
      "│ Global Item Set  1 2 3 4 5 6 7 8 9",
      "│ Your Player Set  6 1 5",
      "│ Shown to you",
      "│   Player 2  7 · 8",
    ]);
  });

  test("says nothing yet when nothing was shown", () => {
    const lines = gameBox({ ...base, shown: [], asked: null });
    assert.ok(lines.includes("│ Shown to you  nothing yet"));
  });

  test("a game without guesses has no Shown row", () => {
    const lines = gameBox({ ...base, shown: null, asked: null });
    assert.equal(
      lines.some((line) => line.includes("Shown to you")),
      false,
    );
  });

  test("the right edge is open: a long set is not padded or cut", () => {
    const globalItems = Array.from({ length: 60 }, (_, index) => index + 1);
    const lines = gameBox({ ...base, globalItems, shown: null, asked: null });
    assert.ok(lines.some((line) => line.endsWith("59 60")));
    assert.ok(lines.every((line) => !line.endsWith(" ")));
  });

  test("emphasis wraps the numbers only, not the padding or the box", () => {
    const view = {
      ...base,
      shown: [{ position: 2, items: [4, 10] }],
      asked: null,
    };
    const marked = gameBox(view, (words) => `<${words}>`);
    assert.ok(marked.includes("│   Player 2   <4> · <10>"));
    assert.equal(marked[0], gameBox(view)[0]);
  });
});
