import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  lookAtGame,
  markPlayerAway,
  markPlayerPresent,
  pauseGame,
  reclaimPlayerSeat,
  replacePlayerWithBot,
  resumeGame,
  sendClientMove,
  tickGame,
} from "mystery-game-client/core";

import {
  NOBODY_HOLDS,
  answer,
  guess,
  groupTable,
  updateOf,
} from "../../support/group-table.ts";
import type { ClientGame } from "mystery-game-client/core";

const VALID = { status: "Valid" };
const refused = (reason: string) => ({ status: "Invalid", reason });
const factsAt = (game: ClientGame, now: number) => lookAtGame(game, now).facts;
const seatsOf = (game: ClientGame, now: number) =>
  factsAt(game, now).seatStates.map(({ state }) => state);

describe("pauseGame and resumeGame", () => {
  test("a pause stops the time, and says how much is left", () => {
    const { ana } = groupTable();
    assert.deepEqual(pauseGame(ana, 10), VALID);
    const { isPaused, remainingTime, timeEndsAt } = factsAt(ana, 1000);
    assert.deepEqual([isPaused, remainingTime, timeEndsAt], [true, 20, null]);
    assert.deepEqual(resumeGame(ana, 1000), VALID);
    const after = factsAt(ana, 1000);
    assert.deepEqual(
      [after.isPaused, after.remainingTime, after.timeEndsAt],
      [false, null, 1020],
    );
  });

  test("nobody can act during it, and the turn is not lost", () => {
    const { ana } = groupTable();
    pauseGame(ana, 10);
    assert.deepEqual(sendClientMove(ana, guess(1, 2), 500), {
      status: "Refused",
      reason: "this game is paused",
    });
    assert.deepEqual(factsAt(ana, 500).positionsToAct, [1]);
  });

  test("the engine refuses a second pause, and a resume without one", () => {
    const { ana } = groupTable();
    assert.deepEqual(resumeGame(ana, 1), refused("this game is not paused"));
    pauseGame(ana, 1);
    assert.deepEqual(pauseGame(ana, 2), refused("this game is already paused"));
  });

  test("a game without a time limit has no time left to show", () => {
    const { ana } = groupTable(0, false);
    pauseGame(ana, 10);
    const { isPaused, remainingTime } = factsAt(ana, 10);
    assert.deepEqual([isPaused, remainingTime], [true, null]);
  });
});

describe("tickGame", () => {
  test("ends a turn when its time ended, and says so once", () => {
    const { ana } = groupTable();
    assert.equal(tickGame(ana, 29), false);
    assert.equal(tickGame(ana, 30), true);
    assert.equal(tickGame(ana, 30), false);
    assert.deepEqual(factsAt(ana, 30).positionsToAct, [2]);
  });
});

describe("markPlayerAway and markPlayerPresent", () => {
  test("the turns of who is away pass, and it is not a lost time", () => {
    const { ana, eva } = groupTable();
    assert.deepEqual(markPlayerAway(eva, "ana", 5), VALID);
    const { newEvents, facts } = lookAtGame(eva, 5);
    assert.deepEqual(newEvents, [{ type: "WasAway", position: 1 }]);
    assert.deepEqual(facts.positionsToAct, [2]);
    assert.deepEqual(seatsOf(eva, 5), ["Away", "Present", "Present"]);
    assert.deepEqual(markPlayerPresent(eva, "ana", 6), VALID);
    assert.deepEqual(seatsOf(ana, 6), ["Present", "Present", "Present"]);
  });

  test("a move for a turn that passed meanwhile is too late", () => {
    const { ana, eva } = groupTable();
    lookAtGame(ana, 0);
    markPlayerAway(eva, "ana", 5);
    assert.equal(sendClientMove(ana, guess(1, 2), 6).status, "TooLate");
  });

  test("the engine responds for who is away", () => {
    const { ana, leo } = groupTable();
    markPlayerAway(leo, "eva", 1);
    const { newEvents } = updateOf(
      sendClientMove(ana, guess(...NOBODY_HOLDS), 2),
    );
    assert.deepEqual(newEvents.at(-1), { type: "Skipped", position: 2 });
    assert.deepEqual(factsAt(leo, 2).positionsToAct, [3]);
  });

  test("during a pause no turn passes until the game goes on", () => {
    const { ana, eva } = groupTable();
    pauseGame(eva, 5);
    markPlayerAway(eva, "ana", 6);
    assert.deepEqual(lookAtGame(eva, 6).events, []);
    markPlayerPresent(eva, "ana", 50);
    resumeGame(eva, 60);
    const { positionsToAct, timeEndsAt } = factsAt(ana, 60);
    assert.deepEqual([positionsToAct, timeEndsAt], [[1], 85]);
  });

  test("the game pauses by itself when everyone is away", () => {
    const { ana } = groupTable();
    for (const playerId of ["eva", "leo", "ana"]) {
      markPlayerAway(ana, playerId, 10);
    }
    assert.equal(factsAt(ana, 10).isPaused, true);
    assert.deepEqual(resumeGame(ana, 11), refused("every player is away"));
    markPlayerPresent(ana, "ana", 20);
    assert.equal(factsAt(ana, 20).isPaused, true);
    assert.deepEqual(resumeGame(ana, 21), VALID);
  });

  test("the engine refuses a player who is not there, or already eliminated", () => {
    const { ana } = groupTable();
    assert.deepEqual(
      markPlayerAway(ana, "mia", 1),
      refused("this player is not in the game"),
    );
    sendClientMove(ana, answer(9, 1), 1);
    assert.deepEqual(
      markPlayerAway(ana, "ana", 2),
      refused("this player is eliminated"),
    );
  });
});

describe("replacePlayerWithBot and reclaimPlayerSeat", () => {
  test("a bot plays the seat until its player takes it back", () => {
    const { ana, eva } = groupTable();
    assert.deepEqual(replacePlayerWithBot(eva, "ana", 1), VALID);
    assert.deepEqual(seatsOf(eva, 1), ["Bot", "Present", "Present"]);
    assert.notDeepEqual(factsAt(eva, 1).positionsToAct, [1]);
    assert.deepEqual(reclaimPlayerSeat(eva, "ana", 2), VALID);
    assert.deepEqual(seatsOf(ana, 2), ["Present", "Present", "Present"]);
  });

  test("the bots finish a game without people", () => {
    const { ana } = groupTable();
    for (const playerId of ["ana", "eva", "leo"]) {
      replacePlayerWithBot(ana, playerId, 1);
    }
    assert.equal(factsAt(ana, 1).isGameOver, true);
    assert.deepEqual(
      reclaimPlayerSeat(ana, "ana", 2),
      refused("this game is over"),
    );
  });
});
