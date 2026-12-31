import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  FinalAnswerAction,
  GuessAction,
  ResponseType,
  isInvalid,
} from "mystery-game-engine";

import {
  lookAtGame,
  sendClientMove,
  startClientGame,
} from "../../../src/core/client-game.ts";
import {
  guessGame,
  guessingResponseGame,
  matchGame,
} from "../../../src/core/game-choices.ts";
import type {
  ClientGame,
  GameUpdate,
  MoveResult,
} from "../../../src/core/client-game.ts";
import { seedOf } from "../../../src/shared/game/seed.ts";
import type { GameSettings } from "mystery-game-engine";

const ID = "ana";
// The smallest match. With this seed the Final Answer Set is 2, the player at 1
// holds 1 and the bot at 2 holds 3.
const smallest = {
  globalSize: 3,
  finalAnswerSetSize: 1,
  playerCount: 2,
  playerSetSize: 1,
};
const SEED = seedOf("2");
const seated = { position: 1, turnTime: null, responseTime: null };
const guess = (...move: number[]) => ({ kind: GuessAction, move });
const answer = (...move: number[]) => ({ kind: FinalAnswerAction, move });
const SKIP = { type: ResponseType.Skip };

function started(settings: GameSettings, seed = SEED): ClientGame {
  const game = startClientGame(settings, ID, 0, seed);
  if (isInvalid(game)) {
    throw new Error(`expected a game, got: ${game.reason}`);
  }
  return game;
}

function updateOf(result: MoveResult): GameUpdate {
  if (result.status === "Refused") {
    throw new Error(`expected an update, got: ${result.reason}`);
  }
  return result.update;
}

describe("startClientGame", () => {
  test("gives the engine's reason when it cannot play", () => {
    const alone = matchGame(ID, { ...smallest, playerCount: 1 }, seated);
    assert.deepEqual(startClientGame(alone, ID, 0, SEED), {
      status: "Invalid",
      reason: "at least 2 players are needed",
    });
  });

  test("refuses a player ID that is not in the settings", () => {
    const game = startClientGame(
      matchGame(ID, smallest, seated),
      "eva",
      0,
      SEED,
    );
    assert.ok(isInvalid(game));
  });
});

describe("a match", () => {
  test("starts with the facts of the player, and nothing happened", () => {
    const game = started(matchGame(ID, smallest, seated));
    const { facts, events, newEvents } = lookAtGame(game, 0);
    assert.deepEqual(events, []);
    assert.deepEqual(newEvents, []);
    assert.deepEqual(facts.globalItemSet, [1, 2, 3]);
    assert.deepEqual(facts.playerSet, [1]);
    assert.equal(facts.guessToRespondTo, null);
    assert.equal(facts.winner, null);
    assert.equal(facts.finalAnswerSet, null);
    assert.equal(facts.isGameOver, false);
  });

  test("a refused move has the engine's reason, and changes nothing", () => {
    const game = started(matchGame(ID, smallest, seated));
    const before = lookAtGame(game, 0);
    assert.deepEqual(sendClientMove(game, guess(9), 0), {
      status: "Refused",
      reason: "item is not in the global item set",
    });
    assert.deepEqual(lookAtGame(game, 0), before);
  });

  test("each event is new once, also in a turn that was still open", () => {
    const game = started(matchGame(ID, smallest, seated));
    const first = updateOf(sendClientMove(game, guess(3), 0));
    const botGuess = first.facts.guessToRespondTo;
    assert.equal(botGuess?.position, 2);
    assert.deepEqual(first.newEvents, [
      { type: "Guessed", position: 1, items: [3] },
      { type: "Showed", position: 2, item: 3 },
      { type: "Guessed", position: 2, items: botGuess.items },
    ]);
    assert.deepEqual(first.facts.shownToYou, [{ item: 3, position: 2 }]);
    assert.deepEqual(first.facts.allowedMoves, [SKIP]);

    const second = updateOf(sendClientMove(game, SKIP, 0));
    assert.deepEqual(second.newEvents, [
      { type: "Skipped", position: 1 },
      { type: "NobodyShowed" },
    ]);
    assert.deepEqual(second.events, [...first.events, ...second.newEvents]);
    assert.deepEqual(lookAtGame(game, 0).newEvents, []);
  });

  test("a correct Final Answer wins, and shows the Final Answer Set", () => {
    const game = started(matchGame(ID, smallest, seated));
    const { facts, newEvents } = updateOf(sendClientMove(game, answer(2), 0));
    assert.deepEqual(newEvents, [
      { type: "Answered", position: 1, items: [2], outcome: "Won" },
    ]);
    assert.deepEqual(facts.winner, { position: 1, answered: true });
    assert.deepEqual(facts.finalAnswerSet, [2]);
    assert.equal(facts.isGameOver, true);
    assert.equal(facts.partition, null);
  });

  test("an incorrect one leaves the last player, who never answered", () => {
    const game = started(matchGame(ID, smallest, seated));
    const { facts } = updateOf(sendClientMove(game, answer(1), 0));
    assert.deepEqual(facts.winner, { position: 2, answered: false });
  });
});

describe("the time to act", () => {
  const timed = matchGame(ID, smallest, { ...seated, turnTime: 10 });

  test("a move before the end is sent", () => {
    const game = started(timed);
    assert.equal(lookAtGame(game, 0).facts.timeEndsAt, 10);
    assert.equal(sendClientMove(game, answer(2), 9.9).status, "Accepted");
  });

  test("a move at the end is not sent: the engine played the turn", () => {
    const game = started(timed);
    const result = sendClientMove(game, answer(2), 10);
    assert.equal(result.status, "TooLate");
    const { facts, newEvents } = updateOf(result);
    assert.deepEqual(newEvents[0], { type: "RanOutOfTime", position: 1 });
    assert.equal(facts.winner, null);
    assert.equal(facts.timeEndsAt, 20);
  });

  test("looking after the end goes on without a move", () => {
    const game = started(timed);
    const { newEvents } = lookAtGame(game, 10);
    assert.deepEqual(newEvents[0], { type: "RanOutOfTime", position: 1 });
  });
});

describe("the tutorials", () => {
  test("a guess ends the game, and every set is shown", () => {
    const game = started(guessGame(ID, smallest));
    const { facts } = updateOf(sendClientMove(game, guess(3), 0));
    assert.equal(facts.isGameOver, true);
    assert.equal(facts.winner, null);
    assert.equal(facts.partition?.subsets.length, 3);
  });

  test("a bot guesses first, and the player must respond", () => {
    const game = started(guessingResponseGame(ID, smallest));
    const { facts, newEvents } = lookAtGame(game, 0);
    assert.equal(facts.position, 2);
    assert.deepEqual(newEvents, [
      { type: "Guessed", ...facts.guessToRespondTo },
    ]);
  });
});

describe("a seed", () => {
  test("gives the same game again", () => {
    const play = () => {
      const game = started(matchGame(ID, smallest, seated), seedOf("77"));
      sendClientMove(game, guess(3), 0);
      return lookAtGame(game, 0);
    };
    assert.deepEqual(play(), play());
  });
});
