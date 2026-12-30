import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { defaultOptions } from "../../../../src/shared/command-line/arguments.ts";
import {
  CLIENT_ID,
  matchGameOf,
  playBlocksOf,
} from "../../../../src/shared/game/client-games.ts";

describe("playBlocksOf", () => {
  test("a block left out stays open: a random seat and no time limit", () => {
    assert.deepEqual(playBlocksOf({}), {
      position: null,
      turnTime: null,
      responseTime: null,
    });
  });

  test("reads the position and both time limits", () => {
    const options = { position: 3, "turn-time": 30, "response-time": 10 };
    assert.deepEqual(playBlocksOf(options), {
      position: 3,
      turnTime: 30,
      responseTime: 10,
    });
  });

  test("animation adds its allowance to each limit, and no limit stays none", () => {
    const allowance = { turn: 23, response: 5 };
    const options = { "turn-time": 15, "response-time": 10 };
    assert.deepEqual(playBlocksOf(options, allowance), {
      position: null,
      turnTime: 38,
      responseTime: 15,
    });
    const turnOnly = playBlocksOf({ "turn-time": 15 }, allowance);
    assert.equal(turnOnly.responseTime, 20);
    assert.deepEqual(playBlocksOf({}, allowance), playBlocksOf({}));
  });
  test("a limit the engine refuses gets no allowance, so it is still refused", () => {
    const allowance = { turn: 23, response: 5 };
    const options = { "turn-time": 0, "response-time": -3 };
    assert.deepEqual(playBlocksOf(options, allowance), {
      position: null,
      turnTime: 0,
      responseTime: -3,
    });
  });
});

describe("matchGameOf", () => {
  test("the client is the only player ID, and the options set the rest", () => {
    const options = { ...defaultOptions(), position: 2, "turn-time": 30 };
    const game = matchGameOf(options, { turn: 5, response: 1 });
    assert.deepEqual(game.playerIds, [CLIENT_ID]);
    assert.equal(game.botCount, 3);
    assert.deepEqual(game.chosenPositions, [2]);
    assert.deepEqual(game.timeLimits, { mainTurn: 35, response: 31 });
  });
});
