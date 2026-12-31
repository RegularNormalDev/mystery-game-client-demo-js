import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isInvalid,
  joinClientGame,
  lookAtGame,
  lookAtReplay,
  markPlayerAway,
  replaySteps,
  restoreClientGame,
  resumeGame,
  saveClientGame,
  sendClientMove,
} from "mystery-game-client/core";

import {
  NOBODY_HOLDS,
  guess,
  groupTable,
  updateOf,
  valid,
} from "../../support/group-table.ts";
import type {
  ClientGame,
  ReplayLog,
  SavedGame,
} from "mystery-game-client/core";

/** Written down and read again, as an app does with a file. */
function throughText(saved: SavedGame): SavedGame {
  const read: SavedGame = JSON.parse(JSON.stringify(saved));
  return read;
}

function logOf(game: ClientGame, now: number): ReplayLog {
  const { log } = saveClientGame(game, now);
  assert.ok(log !== null);
  return log;
}

describe("saveClientGame and restoreClientGame", () => {
  test("a game comes back paused, with the same turn and the time left", () => {
    const { ana, eva } = groupTable();
    sendClientMove(ana, guess(...NOBODY_HOLDS), 5);
    const saved = throughText(saveClientGame(ana, 8));
    const back = valid(restoreClientGame(saved, "eva", 1000));
    const { facts, events, newEvents } = lookAtGame(back, 1000);
    assert.equal(facts.isPaused, true);
    assert.equal(facts.remainingTime, 7);
    assert.deepEqual(events, lookAtGame(eva, 8).events);
    assert.deepEqual(newEvents, events);
    resumeGame(back, 1010);
    const skipped = sendClientMove(back, facts.allowedMoves?.[0], 1016);
    assert.equal(skipped.status, "Accepted");
    const leo = valid(joinClientGame(back, "leo", 1016));
    assert.deepEqual(lookAtGame(leo, 1016).facts.positionsToAct, [3]);
  });

  test("the first game goes on, as if nobody had saved it", () => {
    const { ana } = groupTable();
    saveClientGame(ana, 8);
    assert.equal(lookAtGame(ana, 8).facts.timeEndsAt, 30);
  });

  test("the engine refuses a saved game that was changed", () => {
    const { ana } = groupTable();
    const saved = saveClientGame(ana, 8);
    const snapshot = { ...saved.snapshot, version: 1 };
    assert.ok(isInvalid(restoreClientGame({ ...saved, snapshot }, "ana", 9)));
    assert.ok(isInvalid(restoreClientGame(saved, "mia", 9)));
  });

  test("a game can come back without its log, and then has none", () => {
    const { ana } = groupTable();
    const saved = { ...saveClientGame(ana, 8), log: null };
    const back = valid(restoreClientGame(saved, "ana", 9));
    assert.equal(saveClientGame(back, 10).log, null);
  });
});

describe("lookAtReplay", () => {
  test("gives the game step by step, as one player saw it", () => {
    const { ana, eva, leo } = groupTable();
    sendClientMove(ana, guess(7, 2), 1);
    const { allowedMoves } = lookAtGame(eva, 1).facts;
    sendClientMove(eva, allowedMoves?.[0], 2);
    markPlayerAway(ana, "eva", 3);
    const log = logOf(leo, 4);
    assert.equal(replaySteps(log), 3);
    const steps = [0, 1, 2, 3].map((step) => valid(lookAtReplay(log, 3, step)));
    assert.deepEqual(
      steps.map(({ newEvents }) => newEvents),
      [
        [],
        [{ type: "Guessed", position: 1, items: [7, 2] }],
        [{ type: "Showed", position: 2, item: "Hidden" }],
        [{ type: "WasAway", position: 2 }],
      ],
    );
    const last = steps.at(-1);
    assert.deepEqual(last?.events, lookAtGame(leo, 4).events);
    assert.deepEqual(last?.facts, lookAtGame(leo, 4).facts);
    assert.deepEqual(valid(lookAtReplay(log, 2, 0)).facts.playerSet, [7, 6]);
  });

  test("goes on after a game that was saved and came back", () => {
    const { ana } = groupTable();
    const back = valid(restoreClientGame(saveClientGame(ana, 8), "ana", 100));
    resumeGame(back, 100);
    const { events } = updateOf(sendClientMove(back, guess(7, 2), 121));
    const log = logOf(back, 121);
    // It came back, it was resumed, and ana guessed.
    assert.equal(replaySteps(log), 3);
    assert.equal(valid(lookAtReplay(log, 1, 1)).facts.remainingTime, 22);
    assert.deepEqual(valid(lookAtReplay(log, 1, 3)).events, events);
  });

  test("has the engine's reason for a step or a player there is not", () => {
    const { ana } = groupTable();
    const log = logOf(ana, 1);
    for (const [player, step] of [
      [1, 1],
      [1, -1],
      [1, 0.5],
      [4, 0],
    ] as const) {
      assert.ok(
        isInvalid(lookAtReplay(log, player, step)),
        `${player} ${step}`,
      );
    }
  });
});
