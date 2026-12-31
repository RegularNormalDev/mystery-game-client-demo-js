import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { AwayChoice, mostVoted } from "../../../src/core/away-vote.ts";

const { Wait, PassTurns, Bot } = AwayChoice;

describe("mostVoted", () => {
  test("the choice with the most votes wins", () => {
    assert.equal(mostVoted([Wait]), Wait);
    assert.equal(mostVoted([Bot, Wait, Bot]), Bot);
    assert.equal(mostVoted([Bot, Wait, PassTurns, Wait]), Wait);
  });

  test("with a tie or no votes, the turns pass", () => {
    assert.equal(mostVoted([]), PassTurns);
    assert.equal(mostVoted([Bot, Wait]), PassTurns);
    assert.equal(mostVoted([Bot, Wait, Bot, Wait, PassTurns]), PassTurns);
  });
});
