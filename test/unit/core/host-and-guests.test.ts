import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  ActionName,
  AwayChoice,
  ResponseType,
  groupGame,
  lookAtGame,
  mainActionMessage,
  openGuest,
  openTable,
  playerIsBack,
  playerLeft,
  receiveFromGuest,
  receiveFromHost,
  responseMessage,
  startClientGame,
  tableFacts,
  tickTable,
  updateLetters,
  voteMessage,
} from "mystery-game-client/core";

import { NOBODY_HOLDS, groupTable, valid } from "../../support/group-table.ts";
import { itemAt } from "../../support/item-at.ts";
import type {
  GameTable,
  GuestGame,
  GuestMessage,
  GuestUpdate,
  HostMessage,
  Letter,
  NotDoneMessage,
  PlayerId,
  Response,
} from "mystery-game-client/core";

const SKIP = { type: ResponseType.Skip } as const;
/** The clock of the guests is far from the one of the host. */
const CLOCK_OFFSET = 5000;
const { Guess, FinalAnswer } = ActionName;

/** As it arrives after a trip through a connection. */
function sent(message: GuestMessage | HostMessage): unknown {
  return JSON.parse(JSON.stringify(message));
}

/** The guests of a table, each with only what the host sent them. */
class Guests {
  readonly table: GameTable;
  readonly #guests = new Map<PlayerId, GuestGame>();
  readonly #news = new Map<PlayerId, GuestUpdate>();
  readonly notDone: [PlayerId, NotDoneMessage][] = [];

  constructor(table: GameTable) {
    this.table = table;
    for (const { playerId } of table.people) {
      this.#guests.set(playerId, openGuest());
    }
    this.deliver(updateLetters(table, 0), 0);
  }

  deliver(letters: readonly Letter[], now: number): void {
    for (const { playerId, message } of letters) {
      const guest = this.#guests.get(playerId);
      assert.ok(guest !== undefined);
      const news = receiveFromHost(guest, sent(message), now + CLOCK_OFFSET);
      assert.ok(news !== null, `not understood: ${JSON.stringify(message)}`);
      if (news.type === "Update") {
        this.#news.set(playerId, news);
      } else {
        this.notDone.push([playerId, news]);
      }
    }
  }

  send(playerId: PlayerId, message: GuestMessage, now: number): void {
    this.deliver(
      receiveFromGuest(this.table, playerId, sent(message), now),
      now,
    );
  }

  /** The last thing this guest saw. */
  seenBy(playerId: PlayerId): GuestUpdate {
    const news = this.#news.get(playerId);
    assert.ok(news !== undefined);
    return news;
  }

  factsOf(playerId: PlayerId) {
    return this.seenBy(playerId).update.facts;
  }
}

function tableOfThree(voteTime: number | null = 20): GameTable {
  return valid(openTable(groupTable().ana, { voteTime }, 0));
}

describe("the messages of a host and its guests", () => {
  test("a guest sees the same as a player on the host", () => {
    const guests = new Guests(tableOfThree());
    guests.send(
      "ana",
      mainActionMessage(guests.factsOf("ana"), Guess, NOBODY_HOLDS),
      1,
    );
    for (const { playerId, game } of guests.table.people) {
      const { facts, events } = lookAtGame(game, 1);
      const seen = guests.seenBy(playerId).update;
      const timeEndsAt = (facts.timeEndsAt ?? 0) + CLOCK_OFFSET;
      assert.deepEqual(seen.facts, { ...facts, timeEndsAt });
      assert.deepEqual(seen.events, events);
    }
  });

  test("the events are new once, for each guest", () => {
    const guests = new Guests(tableOfThree());
    guests.send(
      "ana",
      mainActionMessage(guests.factsOf("ana"), Guess, NOBODY_HOLDS),
      1,
    );
    assert.equal(guests.seenBy("leo").update.newEvents.length, 1);
    guests.send("eva", responseMessage(guests.factsOf("eva"), SKIP), 2);
    assert.deepEqual(guests.seenBy("leo").update.newEvents, [
      { type: "Skipped", position: 2 },
    ]);
  });

  test("the engine's reason goes only to who sent the move", () => {
    const guests = new Guests(tableOfThree());
    guests.send(
      "ana",
      mainActionMessage(guests.factsOf("ana"), FinalAnswer, [1]),
      1,
    );
    assert.deepEqual(guests.notDone, [
      [
        "ana",
        {
          type: "NotDone",
          status: "Refused",
          reason: "size differs from the Final Answer Set",
        },
      ],
    ]);
  });

  test("a move for a turn that ended on the way never counts later", () => {
    const guests = new Guests(tableOfThree());
    const late = mainActionMessage(guests.factsOf("ana"), Guess, [1, 2]);
    // The time of all three ends, and it is the turn of ana again.
    for (const now of [30, 60, 90]) {
      assert.equal(tickTable(guests.table, now), true);
      guests.deliver(updateLetters(guests.table, now), now);
    }
    assert.notEqual(guests.factsOf("ana").turnToAct, null);
    guests.send("ana", late, 91);
    assert.equal(guests.notDone.at(0)?.[1].status, "TooLate");
    assert.equal(guests.factsOf("leo").guessToRespondTo, null);
    assert.equal(guests.factsOf("ana").positionsToAct.at(0), 1);
  });

  test("the same message twice counts once", () => {
    const guests = new Guests(tableOfThree());
    const guess = mainActionMessage(guests.factsOf("ana"), Guess, NOBODY_HOLDS);
    guests.send("ana", guess, 1);
    guests.send("ana", guess, 1);
    assert.equal(guests.notDone.at(0)?.[1].status, "TooLate");
    assert.equal(guests.seenBy("ana").update.events.length, 1);
  });

  test("the vote travels too, on the clock of each guest", () => {
    const guests = new Guests(tableOfThree());
    playerLeft(guests.table, "ana", 10);
    guests.deliver(updateLetters(guests.table, 12), 12);
    const { vote } = guests.seenBy("eva").table;
    assert.equal(vote?.endsAt, 30 + CLOCK_OFFSET);
    assert.equal(guests.factsOf("eva").remainingTime, 20);
    for (const playerId of ["eva", "leo"]) {
      guests.send(playerId, voteMessage(vote.number, AwayChoice.Wait), 13);
    }
    assert.deepEqual(guests.seenBy("leo").table, {
      vote: null,
      lastResult: { number: 1, position: 1, choice: "Wait" },
      waitingFor: [1],
      isPausedByApp: false,
    });
    guests.send("leo", voteMessage(1, AwayChoice.Bot), 14);
    assert.equal(guests.notDone.at(0)?.[1].status, "TooLate");
  });
});

describe("what is not a message", () => {
  const junk: readonly unknown[] = [
    null,
    undefined,
    7,
    "guess",
    [],
    {},
    { type: "MainAction" },
    { type: "MainAction", turn: 0, action: "Cheat", items: [1, 2] },
    { type: "MainAction", turn: 0, action: "GuessAction", items: "12" },
    { type: "MainAction", turn: "0", action: "GuessAction", items: [1, 2] },
    { type: "Response", turn: 0, response: null },
    { type: "Response", turn: 0, response: { type: "Show" } },
    { type: "Vote", vote: 1, choice: "constructor" },
    { type: "Update" },
  ];

  test("from a guest is answered and changes nothing", () => {
    const table = tableOfThree();
    const before = updateLetters(table, 1);
    const answer = {
      playerId: "ana",
      message: { type: "NotDone", status: "NotUnderstood", reason: null },
    };
    for (const message of junk) {
      assert.deepEqual(receiveFromGuest(table, "ana", message, 1), [answer]);
    }
    assert.deepEqual(updateLetters(table, 1), before);
  });

  test("from somebody who is not at the table neither", () => {
    const table = tableOfThree();
    const move = { type: "MainAction", turn: 0, action: Guess, items: [1, 2] };
    const [letter, ...others] = receiveFromGuest(table, "mia", move, 1);
    assert.deepEqual(others, []);
    assert.equal(letter?.message.type, "NotDone");
  });

  test("from the host is null, and so is an update without a field", () => {
    const guest = openGuest();
    for (const message of junk) {
      assert.equal(receiveFromHost(guest, message, 1), null);
    }
    const [letter] = updateLetters(tableOfThree(), 1);
    assert.ok(letter?.message.type === "Update");
    const { facts, ...rest } = letter.message;
    for (const name of Object.keys(facts)) {
      const without = Object.fromEntries(
        Object.entries(facts).filter(([key]) => key !== name),
      );
      const message = { ...rest, facts: without };
      assert.equal(receiveFromHost(guest, message, 1), null, name);
    }
  });
});

/** Whole numbers from 0, below the one given: the same for the same seed. */
function numbersFrom(seed: number): (below: number) => number {
  let state = seed * 7919;
  return (below) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
}

/** People who play, leave, come back and vote, until the game is over. */
function playToTheEnd(seed: number, voteTime: number | null): Guests {
  const numbers = numbersFrom(seed);
  const settings = groupGame(
    ["ana", "eva", "leo"],
    { globalSize: 10, finalAnswerSetSize: 2, playerCount: 4, playerSetSize: 2 },
    { positions: null, turnTime: 30, responseTime: 10 },
  );
  const engineSeed = String(seed).padStart(64, "0");
  const game = startClientGame(settings, "ana", 0, engineSeed);
  const table = valid(openTable(game, { voteTime }, 0));
  const guests = new Guests(table);
  let now = 0;
  let steps = 0;
  while (!guests.factsOf("ana").isGameOver) {
    steps += 1;
    assert.ok(steps < 3000, `the game of seed ${seed} does not end`);
    now += numbers(6);
    const playerId = ["ana", "eva", "leo"].at(numbers(3)) ?? "ana";
    if (numbers(12) === 0) {
      const change = numbers(3) === 0 ? playerLeft : playerIsBack;
      change(table, playerId, now);
      guests.deliver(updateLetters(table, now), now);
    } else {
      guests.send(playerId, messageOf(guests.seenBy(playerId), numbers), now);
    }
  }
  return guests;
}

function messageOf(
  { update: { facts }, table: { vote } }: GuestUpdate,
  numbers: (below: number) => number,
): GuestMessage {
  if (vote !== null) {
    const choices = Object.values(AwayChoice);
    const choice = choices.at(numbers(choices.length)) ?? AwayChoice.Wait;
    return voteMessage(vote.number, choice);
  }
  if (facts.guessToRespondTo !== null) {
    const { items } = facts.guessToRespondTo;
    const item = items.find((one) => facts.playerSet.includes(one));
    const response: Response =
      item === undefined ? SKIP : { type: ResponseType.Show, item };
    return responseMessage(facts, response);
  }
  const first = numbers(9);
  const items = [first, first + 1].map((index) =>
    itemAt(facts.globalItemSet, index),
  );
  return mainActionMessage(
    facts,
    numbers(8) === 0 ? FinalAnswer : Guess,
    items,
  );
}

describe("whole games between a host and three guests", () => {
  for (const voteTime of [null, 15]) {
    const name = voteTime === null ? "without votes" : "with votes";
    test(`${name}, every game ends, and everyone sees the same end`, () => {
      const results = new Set<string>();
      for (let seed = 1; seed <= 60; seed += 1) {
        const guests = playToTheEnd(seed, voteTime);
        const winners = ["ana", "eva", "leo"].map(
          (playerId) => guests.factsOf(playerId).winner,
        );
        assert.ok(winners[0] !== null);
        assert.deepEqual(winners, [winners[0], winners[0], winners[0]]);
        const { lastResult } = tableFacts(guests.table, 0);
        results.add(lastResult?.choice ?? "none");
      }
      // The games would prove little if nobody had left.
      assert.equal(results.size > 1, voteTime !== null);
    });
  }
});
