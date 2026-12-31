import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ResponseType,
  groupGame,
  isInvalid,
  joinClientGame,
  lookAtGame,
  pauseGame,
  resumeGame,
  sendClientMove,
  startClientGame,
} from "mystery-game-client/core";

import {
  GROUP_SEED,
  NOBODY_HOLDS,
  guess,
  groupTable,
  updateOf,
} from "../../support/group-table.ts";

const SKIP = { type: ResponseType.Skip };
const sizes = {
  globalSize: 10,
  finalAnswerSetSize: 2,
  playerCount: 3,
  playerSetSize: 2,
};
const open = { positions: null, turnTime: null, responseTime: null };

describe("groupGame", () => {
  test("bots play the positions nobody takes", () => {
    const game = groupGame(["ana", "eva"], { ...sizes, playerCount: 4 }, open);
    assert.deepEqual(game.playerIds, ["ana", "eva"]);
    assert.equal(game.botCount, 2);
  });

  test("the engine refuses more people than players, or a missing seat", () => {
    const reasonFor = (
      playerIds: readonly string[],
      positions: number[] | null,
    ) => {
      const settings = groupGame(playerIds, sizes, { ...open, positions });
      const game = startClientGame(settings, "ana", 0, GROUP_SEED);
      return isInvalid(game) ? game.reason : null;
    };
    assert.equal(
      reasonFor(["ana", "eva", "leo", "mia"], null),
      "the number of bots must be 0 or more",
    );
    assert.equal(
      reasonFor(["ana", "eva"], [1]),
      "each player of the client needs a position",
    );
  });
});

describe("several people in one game", () => {
  test("each one sees their own items, and whose turn it is", () => {
    const { ana, eva, leo } = groupTable();
    const facts = [ana, eva, leo].map((game) => lookAtGame(game, 0).facts);
    assert.deepEqual(
      facts.map(({ position, playerSet }) => [position, playerSet]),
      [
        [1, [9, 1]],
        [2, [7, 6]],
        [3, [5, 4]],
      ],
    );
    for (const { positionsToAct } of facts) {
      assert.deepEqual(positionsToAct, [1]);
    }
  });

  test("only who must respond has a guess to respond to", () => {
    const { ana, eva, leo } = groupTable();
    const mine = updateOf(sendClientMove(ana, guess(5, 2), 1)).facts;
    assert.deepEqual(mine.positionsToAct, [2]);
    assert.equal(mine.guessToRespondTo, null);
    assert.equal(lookAtGame(leo, 1).facts.guessToRespondTo, null);
    const { facts } = lookAtGame(eva, 1);
    assert.deepEqual(facts.guessToRespondTo, { position: 1, items: [5, 2] });
    assert.deepEqual(facts.allowedMoves, [SKIP]);
  });

  test("an item shown is known only to the guesser and who showed it", () => {
    const { ana, eva, leo } = groupTable();
    sendClientMove(ana, guess(7, 2), 1);
    lookAtGame(eva, 1);
    sendClientMove(eva, { type: ResponseType.Show, item: 7 }, 2);
    const lastOf = (game: typeof ana) => lookAtGame(game, 2).events.at(-1);
    const showed = { type: "Showed", position: 2 };
    assert.deepEqual(lastOf(ana), { ...showed, item: 7 });
    assert.deepEqual(lastOf(eva), { ...showed, item: 7 });
    assert.deepEqual(lastOf(leo), { ...showed, item: "Hidden" });
  });

  test("the events of the others are new for each person, once", () => {
    const { ana, eva } = groupTable();
    sendClientMove(ana, guess(...NOBODY_HOLDS), 1);
    const guessed = { type: "Guessed", position: 1, items: NOBODY_HOLDS };
    assert.deepEqual(lookAtGame(eva, 1).newEvents, [guessed]);
    assert.deepEqual(lookAtGame(eva, 1).newEvents, []);
  });

  test("a move out of turn is refused with the engine's reason", () => {
    const { eva } = groupTable();
    assert.deepEqual(sendClientMove(eva, guess(1, 2), 1), {
      status: "Refused",
      reason: "this player does not have to act now",
    });
  });

  test("somebody who joins again gets every event so far", () => {
    const { ana, eva } = groupTable();
    sendClientMove(ana, guess(...NOBODY_HOLDS), 1);
    lookAtGame(eva, 1);
    const again = joinClientGame(ana, "eva", 2);
    assert.ok(!isInvalid(again));
    assert.equal(lookAtGame(again, 2).newEvents.length, 1);
    assert.ok(isInvalid(joinClientGame(ana, "mia", 2)));
  });
});

describe("the time to act, with several people", () => {
  test("a move is on time even if the others moved since the last look", () => {
    const { ana, eva, leo } = groupTable();
    // Their last look said that the time of ana ends at 30.
    lookAtGame(eva, 0);
    sendClientMove(ana, guess(...NOBODY_HOLDS), 29);
    assert.equal(sendClientMove(eva, SKIP, 35).status, "Accepted");
    assert.equal(sendClientMove(leo, SKIP, 44).status, "Accepted");
  });

  test("a pause gives the time back, so a later move is not too late", () => {
    const { ana } = groupTable();
    lookAtGame(ana, 0);
    pauseGame(ana, 10);
    resumeGame(ana, 100);
    assert.equal(sendClientMove(ana, guess(1, 2), 119).status, "Accepted");
  });

  test("a move for a turn that ended never counts for a later turn", () => {
    const { ana, eva, leo } = groupTable();
    lookAtGame(ana, 0);
    // Each turn ends by itself, and at 90 ana must act again.
    for (const now of [30, 60, 90]) {
      lookAtGame(eva, now);
    }
    assert.deepEqual(lookAtGame(leo, 90).facts.positionsToAct, [1]);
    const late = sendClientMove(ana, guess(1, 2), 91);
    assert.equal(late.status, "TooLate");
    assert.deepEqual(
      updateOf(late).newEvents,
      [1, 2, 3].map((position) => ({ type: "RanOutOfTime", position })),
    );
    assert.equal(sendClientMove(ana, guess(1, 2), 92).status, "Accepted");
  });
});
