import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  FinalAnswerAction,
  FinalAnswerOutcome,
  GuessAction,
  Hidden,
} from "mystery-game-engine";

import {
  endsTurn,
  eventsOfTurn,
  eventsSeenBy,
  itemsShownTo,
} from "../../../src/core/turn-events.ts";
import { guessTurn } from "../../support/guess-turn.ts";
import type { PlayedTurn } from "mystery-game-engine";

const answerTurn = (move: unknown, outcome: unknown): PlayedTurn => ({
  position: 2,
  action: { kind: FinalAnswerAction, actorPosition: 2 },
  move,
  outcome,
});
const lostTurn: PlayedTurn = {
  position: 3,
  action: null,
  move: null,
  outcome: "OutOfTime",
};
const guessed = { type: "Guessed", position: 2, items: [1, 4] };

describe("eventsOfTurn", () => {
  test("a guess, who skipped it, then who showed an item", () => {
    const outcome = { skippedBy: [3, 4], shownBy: 1, shownItem: 4 };
    assert.deepEqual(eventsOfTurn(guessTurn(2, outcome)), [
      guessed,
      { type: "Skipped", position: 3 },
      { type: "Skipped", position: 4 },
      { type: "Showed", position: 1, item: 4 },
    ]);
  });

  test("an item the player may not know stays hidden", () => {
    const outcome = { skippedBy: [], shownBy: 1, shownItem: Hidden };
    assert.deepEqual(eventsOfTurn(guessTurn(2, outcome)).at(-1), {
      type: "Showed",
      position: 1,
      item: Hidden,
    });
  });

  test("says when nobody showed an item", () => {
    const outcome = { skippedBy: [3], shownBy: null, shownItem: null };
    assert.deepEqual(eventsOfTurn(guessTurn(2, outcome)).at(-1), {
      type: "NobodyShowed",
    });
  });

  test("a Final Answer has the engine's outcome", () => {
    const { Lost } = FinalAnswerOutcome;
    assert.deepEqual(eventsOfTurn(answerTurn([1, 4], Lost)), [
      { type: "Answered", position: 2, items: [1, 4], outcome: Lost },
    ]);
  });

  test("a turn whose time ran out has no move", () => {
    assert.deepEqual(eventsOfTurn(lostTurn), [
      { type: "RanOutOfTime", position: 3 },
    ]);
  });

  test("a move without items, or an unknown outcome, throws", () => {
    assert.throws(
      () => eventsOfTurn(answerTurn(7, FinalAnswerOutcome.Won)),
      /the move has no items: expected a list, got 7/,
    );
    assert.throws(
      () => eventsOfTurn(answerTurn([1], "Maybe")),
      /expected a guess or an answer, got "Maybe"/,
    );
  });
});

describe("eventsSeenBy", () => {
  const outcome = { skippedBy: [3, 4], shownBy: 1, shownItem: Hidden };
  const open = eventsSeenBy({
    playedTurns: [lostTurn],
    subTurn: {
      mainAction: { kind: GuessAction, actorPosition: 2 },
      mainMove: [1, 4],
      actedPositions: [3],
      currentActor: 4,
    },
  });

  test("a guess still open gives the skips so far", () => {
    assert.deepEqual(open.slice(1), [
      guessed,
      { type: "Skipped", position: 3 },
    ]);
  });

  test("the events of an open turn stay the same when it ends", () => {
    const ended = eventsSeenBy({
      playedTurns: [lostTurn, guessTurn(2, outcome)],
      subTurn: null,
    });
    assert.deepEqual(ended.slice(0, open.length), open);
  });
});

describe("endsTurn", () => {
  test("only the last event of each turn does", () => {
    const showed = { skippedBy: [3], shownBy: 1, shownItem: 4 };
    const nobody = { skippedBy: [3], shownBy: null, shownItem: null };
    for (const turn of [
      guessTurn(2, showed),
      guessTurn(2, nobody),
      answerTurn([1, 4], FinalAnswerOutcome.Won),
      lostTurn,
    ]) {
      const ends = eventsOfTurn(turn).map(endsTurn);
      assert.equal(ends.indexOf(true), ends.length - 1);
    }
  });
});

describe("itemsShownTo", () => {
  test("only the player's own guesses, each item once for each player", () => {
    const shownBy = (position: number, item: number) =>
      guessTurn(2, { skippedBy: [], shownBy: position, shownItem: item });
    const hidden = { skippedBy: [], shownBy: 1, shownItem: Hidden };
    const playedTurns = [
      shownBy(4, 8),
      guessTurn(3, hidden),
      lostTurn,
      shownBy(1, 7),
      shownBy(4, 8),
    ];
    assert.deepEqual(itemsShownTo({ position: 2, playedTurns }), [
      { item: 8, position: 4 },
      { item: 7, position: 1 },
    ]);
  });
});
