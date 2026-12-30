import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  finalAnswerGame,
  guessGame,
  guessingResponseGame,
  matchGame,
} from "../../../src/core/game-choices.ts";
import {
  SCENARIO_BLOCKS,
  playBlocksOf,
} from "../../../src/shared/game/client-games.ts";

const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 2,
  playerCount: 3,
  playerSetSize: 2,
};
const noLimits = { mainTurn: null, response: null };

describe("the whole games take the blocks", () => {
  test("without a position the engine draws the seat", () => {
    const game = matchGame("ana", sizes, playBlocksOf({}));
    assert.equal(game.chosenPositions, null);
    assert.deepEqual(game.timeLimits, noLimits);
    assert.equal(game.botCount, 2);
  });

  test("a chosen position is the client's only one", () => {
    const game = finalAnswerGame("ana", sizes, playBlocksOf({ position: 3 }));
    assert.deepEqual(game.chosenPositions, [3]);
  });

  test("the response time is the turn time when it is left out", () => {
    const blocks = { position: null, turnTime: 30, responseTime: null };
    const game = matchGame("ana", sizes, blocks);
    assert.deepEqual(game.timeLimits, { mainTurn: 30, response: 30 });
  });

  test("a scenario sits the client at position 1, with no time limit", () => {
    const game = finalAnswerGame("ana", null, SCENARIO_BLOCKS);
    assert.deepEqual(game.chosenPositions, [1]);
    assert.deepEqual(game.timeLimits, noLimits);
  });
});

describe("the tutorials keep their seat", () => {
  test("the client guesses at 1, and responds at 2", () => {
    assert.deepEqual(guessGame("ana", sizes).chosenPositions, [1]);
    assert.deepEqual(guessingResponseGame("ana", sizes).chosenPositions, [2]);
    assert.deepEqual(
      guessingResponseGame("ana", sizes, 3).chosenPositions,
      [3],
    );
  });
});

describe("the player ID", () => {
  test("is the one the app gives, in every game", () => {
    const blocks = playBlocksOf({});
    for (const game of [
      matchGame("ana", sizes, blocks),
      finalAnswerGame("ana", sizes, blocks),
      guessGame("ana", sizes),
      guessingResponseGame("ana", sizes),
    ]) {
      assert.deepEqual(game.playerIds, ["ana"]);
    }
  });
});
