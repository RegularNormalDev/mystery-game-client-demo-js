import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  AwayChoice,
  castVote,
  endWait,
  isInvalid,
  lookAtGame,
  openTable,
  pauseTable,
  playerIsBack,
  playerLeft,
  restoreClientGame,
  resumeTable,
  saveClientGame,
  sendClientMove,
  tableFacts,
  tickTable,
} from "mystery-game-client/core";

import { answer, groupTable, valid } from "../../support/group-table.ts";
import type { AwayChoiceName, GameTable } from "mystery-game-client/core";

const VALID = { status: "Valid" };
const { Wait, PassTurns, Bot } = AwayChoice;
const VOTE_TIME = 20;

/** Ana, eva and leo at the positions 1, 2 and 3, from the time 0. */
function tableOf(voteTime: number | null = VOTE_TIME): GameTable {
  return valid(openTable(groupTable().ana, { voteTime }, 0));
}

/** The game as ana sees it. */
function factsAt(table: GameTable, now: number) {
  return lookAtGame(table.game, now).facts;
}

function seatsAt(table: GameTable, now: number) {
  return factsAt(table, now).seatStates.map(({ state }) => state);
}

function vote(
  table: GameTable,
  number: number,
  votes: Record<string, AwayChoiceName>,
  now: number,
) {
  return Object.entries(votes).map(([playerId, choice]) =>
    castVote(table, playerId, { vote: number, choice }, now),
  );
}

describe("openTable", () => {
  test("knows everyone's seat, and has nothing to vote on", () => {
    const table = tableOf();
    assert.deepEqual(
      table.people.map(({ playerId, position }) => [playerId, position]),
      [
        ["ana", 1],
        ["eva", 2],
        ["leo", 3],
      ],
    );
    assert.deepEqual(tableFacts(table, 0), {
      vote: null,
      lastResult: null,
      waitingFor: [],
      isPausedByApp: false,
    });
  });

  test("passes on why there is no game", () => {
    const refused = { status: "Invalid", reason: "no game" } as const;
    assert.deepEqual(openTable(refused, { voteTime: null }, 0), refused);
  });

  test("a saved game stays paused until the table resumes it", () => {
    const saved = saveClientGame(groupTable().ana, 10);
    const back = restoreClientGame(saved, "eva", 500);
    const table = valid(openTable(back, { voteTime: VOTE_TIME }, 500));
    playerLeft(table, "leo", 501);
    vote(table, 1, { ana: Bot, eva: Bot }, 502);
    assert.equal(factsAt(table, 502).isPaused, true);
    assert.equal(resumeTable(table, 510), true);
    assert.equal(factsAt(table, 510).timeEndsAt, 530);
  });
});

describe("a table that does not vote", () => {
  test("the turns of who left pass at once, until they are back", () => {
    const table = tableOf(null);
    assert.deepEqual(playerLeft(table, "ana", 5), VALID);
    assert.equal(tableFacts(table, 5).vote, null);
    assert.deepEqual(factsAt(table, 5).positionsToAct, [2]);
    assert.deepEqual(playerIsBack(table, "ana", 6), VALID);
    assert.deepEqual(seatsAt(table, 6), ["Present", "Present", "Present"]);
  });

  test("goes on by itself when somebody is back after everyone left", () => {
    const table = tableOf(null);
    for (const playerId of ["eva", "leo", "ana"]) {
      playerLeft(table, playerId, 10);
    }
    assert.equal(factsAt(table, 400).isPaused, true);
    playerIsBack(table, "ana", 500);
    const { isPaused, timeEndsAt } = factsAt(table, 500);
    assert.deepEqual([isPaused, timeEndsAt], [false, 520]);
  });
});

describe("a vote", () => {
  test("pauses the game, and nobody loses a turn", () => {
    const table = tableOf();
    assert.deepEqual(playerLeft(table, "ana", 10), VALID);
    assert.deepEqual(tableFacts(table, 10).vote, {
      number: 1,
      position: 1,
      endsAt: 30,
      voters: [2, 3],
      voted: [],
    });
    const { isPaused, remainingTime, positionsToAct } = factsAt(table, 29);
    assert.deepEqual([isPaused, remainingTime], [true, 20]);
    assert.deepEqual(positionsToAct, [1]);
  });

  test("ends when everyone present has voted", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    assert.deepEqual(vote(table, 1, { ana: Bot }, 11), ["Counted"]);
    assert.deepEqual(tableFacts(table, 11).vote?.voted, [1]);
    vote(table, 1, { leo: Bot }, 12);
    const facts = tableFacts(table, 12);
    assert.equal(facts.vote, null);
    assert.deepEqual(facts.lastResult, { number: 1, position: 2, choice: Bot });
    assert.deepEqual(seatsAt(table, 12), ["Present", "Bot", "Present"]);
    assert.equal(factsAt(table, 12).timeEndsAt, 32);
  });

  test("ends when its time ends, with the votes there are", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    vote(table, 1, { ana: Bot }, 11);
    assert.equal(tickTable(table, 29), false);
    assert.equal(tickTable(table, 30), true);
    assert.equal(tableFacts(table, 30).lastResult?.choice, Bot);
    assert.equal(tickTable(table, 31), false);
  });

  test("without votes the turns pass, and the game goes on", () => {
    const table = tableOf();
    playerLeft(table, "ana", 10);
    tickTable(table, 30);
    assert.equal(tableFacts(table, 30).lastResult?.choice, PassTurns);
    const { isPaused, positionsToAct } = factsAt(table, 30);
    assert.deepEqual([isPaused, positionsToAct], [false, [2]]);
  });

  test("a second vote of the same person takes the place of the first", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    vote(table, 1, { ana: Bot }, 11);
    vote(table, 1, { ana: Wait }, 12);
    vote(table, 1, { leo: Wait }, 13);
    assert.equal(tableFacts(table, 13).lastResult?.choice, Wait);
  });

  test("only who is present votes, and only in the open vote", () => {
    const table = tableOf();
    assert.deepEqual(vote(table, 1, { ana: Bot }, 9), ["NoSuchVote"]);
    playerLeft(table, "eva", 10);
    assert.deepEqual(vote(table, 1, { eva: Wait, mia: Wait }, 11), [
      "NotAVoter",
      "NotAVoter",
    ]);
    assert.deepEqual(vote(table, 2, { ana: Bot }, 11), ["NoSuchVote"]);
    assert.deepEqual(vote(table, 1, { ana: Bot }, 30), ["NoSuchVote"]);
  });

  test("an eliminated player votes too, and leaving opens no vote", () => {
    const table = tableOf();
    sendClientMove(table.game, answer(9, 1), 1);
    assert.deepEqual(playerLeft(table, "ana", 2), {
      status: "Invalid",
      reason: "this player is eliminated",
    });
    assert.equal(tableFacts(table, 2).vote, null);
    assert.equal(factsAt(table, 2).isPaused, false);
    playerLeft(table, "eva", 3);
    assert.deepEqual(tableFacts(table, 3).vote?.voters, [1, 3]);
  });

  test("is over when the player is back, and nothing changed", () => {
    const table = tableOf();
    playerLeft(table, "ana", 10);
    assert.deepEqual(playerIsBack(table, "ana", 15), VALID);
    const facts = tableFacts(table, 15);
    assert.deepEqual([facts.vote, facts.lastResult], [null, null]);
    const { positionsToAct, timeEndsAt } = factsAt(table, 15);
    assert.deepEqual([positionsToAct, timeEndsAt], [[1], 35]);
  });
});

describe("when more players leave", () => {
  test("each one gets a vote, one after the other", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    playerLeft(table, "leo", 12);
    assert.deepEqual(tableFacts(table, 12).vote?.voters, [1]);
    vote(table, 1, { ana: Bot }, 13);
    const second = tableFacts(table, 13).vote;
    assert.deepEqual(
      [second?.number, second?.position, second?.endsAt],
      [2, 3, 33],
    );
    assert.equal(factsAt(table, 13).isPaused, true);
    vote(table, 2, { ana: PassTurns }, 14);
    assert.deepEqual(seatsAt(table, 14), ["Present", "Bot", "Away"]);
    assert.equal(factsAt(table, 14).isPaused, false);
  });

  test("the vote of who left meanwhile does not count", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    vote(table, 1, { leo: Bot }, 11);
    playerLeft(table, "leo", 12);
    vote(table, 1, { ana: Wait }, 13);
    assert.deepEqual(tableFacts(table, 13).lastResult?.choice, Wait);
  });

  test("the vote ends when who had not voted leaves", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    vote(table, 1, { ana: Bot }, 11);
    playerLeft(table, "leo", 12);
    const { lastResult, vote: next } = tableFacts(table, 12);
    assert.equal(lastResult?.choice, Bot);
    assert.equal(next?.position, 3);
  });

  test("with nobody there, the game waits until somebody is back", () => {
    const table = tableOf();
    for (const playerId of ["eva", "leo", "ana"]) {
      playerLeft(table, playerId, 10);
    }
    assert.equal(tableFacts(table, 10).vote, null);
    assert.equal(factsAt(table, 10).isPaused, true);
    playerIsBack(table, "ana", 100);
    assert.equal(factsAt(table, 100).isPaused, false);
  });
});

describe("waiting for a player", () => {
  function waiting(): GameTable {
    const table = tableOf();
    playerLeft(table, "ana", 10);
    vote(table, 1, { eva: Wait, leo: Wait }, 11);
    return table;
  }

  test("has no limit, and ends when they are back", () => {
    const table = waiting();
    assert.deepEqual(tableFacts(table, 11).waitingFor, [1]);
    assert.equal(tickTable(table, 100000), false);
    assert.equal(factsAt(table, 100000).isPaused, true);
    playerIsBack(table, "ana", 100000);
    assert.deepEqual(tableFacts(table, 100000).waitingFor, []);
    assert.equal(factsAt(table, 100000).timeEndsAt, 100020);
  });

  test("ends when the app says so, and then the turns pass", () => {
    const table = waiting();
    assert.equal(endWait(table, "eva", 50), false);
    assert.equal(endWait(table, "ana", 50), true);
    assert.deepEqual(factsAt(table, 50).positionsToAct, [2]);
  });
});

describe("a player whose seat a bot has", () => {
  test("takes it back", () => {
    const table = tableOf();
    playerLeft(table, "leo", 10);
    vote(table, 1, { ana: Bot, eva: Bot }, 11);
    assert.deepEqual(playerIsBack(table, "leo", 12), VALID);
    assert.deepEqual(seatsAt(table, 12), ["Present", "Present", "Present"]);
  });

  test("the engine refuses who never left", () => {
    const table = tableOf();
    assert.ok(isInvalid(playerIsBack(table, "leo", 12)));
    assert.ok(isInvalid(playerIsBack(table, "mia", 12)));
    assert.equal(factsAt(table, 12).isPaused, false);
  });
});

describe("pauseTable and resumeTable", () => {
  test("stop the game for any other reason", () => {
    const table = tableOf();
    assert.equal(resumeTable(table, 9), false);
    assert.equal(pauseTable(table, 10), true);
    assert.equal(pauseTable(table, 11), false);
    assert.equal(factsAt(table, 11).isPaused, true);
    assert.equal(tableFacts(table, 11).isPausedByApp, true);
    assert.equal(resumeTable(table, 50), true);
    assert.equal(factsAt(table, 50).timeEndsAt, 70);
  });

  test("the end of a vote does not end the pause of the app", () => {
    const table = tableOf();
    playerLeft(table, "eva", 10);
    pauseTable(table, 11);
    vote(table, 1, { ana: PassTurns, leo: PassTurns }, 12);
    assert.equal(factsAt(table, 12).isPaused, true);
    resumeTable(table, 13);
    assert.equal(factsAt(table, 13).isPaused, false);
  });

  test("the end of the pause does not end a vote", () => {
    const table = tableOf();
    pauseTable(table, 9);
    playerLeft(table, "eva", 10);
    resumeTable(table, 11);
    assert.equal(factsAt(table, 11).isPaused, true);
    assert.equal(tableFacts(table, 11).vote?.position, 2);
  });
});
