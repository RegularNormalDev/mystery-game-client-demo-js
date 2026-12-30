import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { Hidden } from "mystery-game-engine";

import {
  eventsOfTurn,
  itemsShownTo,
} from "../../../../src/core/turn-events.ts";
import {
  formatShownToYou,
  reportTurn,
  shownByPlayer,
} from "../../../../src/shared/game/match-output.ts";
import { guessTurn } from "../../../support/guess-turn.ts";
import type { GuessOutcome, PlayedTurn } from "mystery-game-engine";

/** The line of a finished turn, as player 1 sees it. */
const lineOf = (turn: PlayedTurn) =>
  reportTurn(eventsOfTurn(turn), { position: 1 }).line;

describe("a finished turn", () => {
  test("keeps another player's shown item hidden", () => {
    const outcome = { skippedBy: [3], shownBy: 4, shownItem: Hidden };
    assert.equal(
      lineOf(guessTurn(2, outcome)),
      "Player 2 guesses 1 4: player 3 skips, player 4 shows an item",
    );
  });

  test("says when everyone skipped", () => {
    const outcome = { skippedBy: [3, 1], shownBy: null, shownItem: null };
    assert.equal(
      lineOf(guessTurn(2, outcome)),
      "Player 2 guesses 1 4: player 3 skips, player 1 skips",
    );
  });

  test("a main turn whose time ran out has no action and no move", () => {
    const lost: PlayedTurn = {
      position: 3,
      action: null,
      move: null,
      outcome: "OutOfTime",
    };
    assert.equal(lineOf(lost), "Player 3 ran out of time and lost the turn.");
  });
});

describe("what was shown to the client", () => {
  const shownAfter = (playedTurns: readonly PlayedTurn[]) =>
    formatShownToYou(itemsShownTo({ position: 2, playedTurns }));
  const guessBy = (
    position: number,
    shownBy: number | null,
    shownItem: GuessOutcome["shownItem"],
  ) => guessTurn(position, { skippedBy: [], shownBy, shownItem });

  test("nothing before any guess", () => {
    assert.deepEqual(shownAfter([]), []);
  });

  test("the items shown to the client's own guesses", () => {
    const turns = [guessBy(2, 3, 4), guessBy(2, null, null), guessBy(2, 1, 1)];
    assert.deepEqual(shownAfter(turns), ["4 by player 3", "1 by player 1"]);
  });

  test("an item shown again by the same player is listed once", () => {
    const turns = [guessBy(2, 4, 8), guessBy(2, 1, 7), guessBy(2, 4, 8)];
    assert.deepEqual(shownAfter(turns), ["8 by player 4", "7 by player 1"]);
  });

  test("leaves out the guesses of others and lost turns", () => {
    const lost: PlayedTurn = {
      position: 2,
      action: null,
      move: null,
      outcome: "OutOfTime",
    };
    assert.deepEqual(shownAfter([guessBy(3, 2, Hidden), lost]), []);
  });

  test("by player: each item once, in the order of the positions", () => {
    const turns = [
      guessBy(2, 4, 7),
      guessBy(2, 3, 1),
      guessBy(2, 4, 5),
      guessBy(2, 4, 7),
      guessBy(2, null, null),
      guessBy(3, 1, 9),
    ];
    const shown = (played: readonly PlayedTurn[]) =>
      itemsShownTo({ position: 2, playedTurns: played });
    assert.deepEqual(shownByPlayer(shown(turns)), [
      { position: 3, items: [1] },
      { position: 4, items: [7, 5] },
    ]);
    assert.deepEqual(shownByPlayer(shown([])), []);
  });
});
