import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { completeGame, isInvalid } from "mystery-game-engine";

import { lookAtGame, startClientGame } from "../../../src/core/client-game.ts";
import { guessGame, matchGame } from "../../../src/core/game-choices.ts";
import { gameSetSizesOf } from "../../../src/core/game-set-sizes.ts";
import { seedOf } from "../../../src/shared/game/seed.ts";

const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 3,
  playerCount: 4,
  playerSetSize: 1,
};
const blocks = { position: null, turnTime: null, responseTime: null };

describe("the set sizes of a game, before it starts", () => {
  test("have the Remaining Item Set", () => {
    assert.deepEqual(gameSetSizesOf(matchGame("ana", sizes, blocks)), {
      ...sizes,
      remainingItemSetSize: 3,
    });
  });

  test("it is 0 when every item is in another set", () => {
    const full = matchGame("ana", { ...sizes, globalSize: 7 }, blocks);
    assert.deepEqual(gameSetSizesOf(full), {
      ...sizes,
      globalSize: 7,
      remainingItemSetSize: 0,
    });
  });

  test("a game that leaves the global size open has nothing over", () => {
    const settings = { ...completeGame(["ana"]), botCount: 3 };
    assert.deepEqual(gameSetSizesOf(settings), {
      globalSize: 10,
      finalAnswerSetSize: 2,
      playerCount: 4,
      playerSetSize: 2,
      remainingItemSetSize: 0,
    });
  });

  test("it is the size the engine deals", () => {
    const settings = guessGame("ana", sizes);
    const game = startClientGame(settings, "ana", 0, seedOf("7"));
    const expected = gameSetSizesOf(settings);
    assert.ok(!isInvalid(game) && !isInvalid(expected));
    assert.equal(lookAtGame(game, 0).facts.isGameOver, false);
    const { remainingItemSet } = game.session.partition;
    assert.equal(remainingItemSet.length, expected.remainingItemSetSize);
  });

  test("settings the engine refuses give its reason, not a size", () => {
    const tooSmall = matchGame("ana", { ...sizes, globalSize: 5 }, blocks);
    assert.deepEqual(gameSetSizesOf(tooSmall), {
      status: "Invalid",
      reason: "not enough items for every set",
    });
  });
});
