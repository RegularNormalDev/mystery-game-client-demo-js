// The host's side: it plays the game of a table and says what to send to each
// person. It sends nothing itself. The host's own person can play in the same
// way, with messages that never leave the machine.
import type { PlayerId } from "mystery-game-engine";

import { lookAtGame, sendMoveForTurn } from "./client-game.ts";
import {
  ACTION_OF_NAME,
  GuestMessageType,
  HostMessageType,
  NotDoneStatus,
  isGuestMessage,
} from "./game-messages.ts";
import { BallotStatus, castVote, tableFacts, tickTable } from "./game-table.ts";
import type { MoveResult } from "./client-game.ts";
import type { GameFacts } from "./game-facts.ts";
import type {
  GuestMessage,
  HostMessage,
  NotDoneMessage,
  SentFacts,
  SentTable,
} from "./game-messages.ts";
import type { GameTable, TablePerson } from "./game-table.ts";

/** One message and who gets it, and nobody else. */
export type Letter = {
  readonly playerId: PlayerId;
  readonly message: HostMessage;
};

/**
 * The game as it is now, for each person at the table. Send these after the
 * start, and after every call that changed something, such as playerLeft.
 *
 * @example
 * if (tickTable(table, now)) send(updateLetters(table, now));
 */
export function updateLetters(
  table: GameTable,
  now: number,
): readonly Letter[] {
  const sentTable = sentTableOf(table, now);
  return table.people.map(({ playerId, game }) => {
    const { facts, events } = lookAtGame(game, now);
    const type = HostMessageType.Update;
    const sentFacts = sentFactsOf(facts, now);
    return {
      playerId,
      message: { type, facts: sentFacts, events, table: sentTable },
    };
  });
}

/**
 * Does what a guest asks, when the engine allows it.
 *
 * @example
 * send(receiveFromGuest(table, "eva", JSON.parse(text), now));
 *
 * @param playerId Who sent it. The app must know that from the connection: a
 *   message does not say it.
 * @param message Anything: what is not a message is answered, never played.
 * @returns What to send now: the new game to everyone when it changed, and to
 *   this guest why their message changed nothing.
 */
export function receiveFromGuest(
  table: GameTable,
  playerId: PlayerId,
  message: unknown,
  now: number,
): readonly Letter[] {
  const hasTimeEnded = tickTable(table, now);
  const problem = problemWith(table, playerId, message, now);
  const answers = problem === null ? [] : [{ playerId, message: problem }];
  // Who came too late has not seen the game as it is now.
  const isNews = problem === null || problem.status === NotDoneStatus.TooLate;
  return isNews || hasTimeEnded
    ? [...answers, ...updateLetters(table, now)]
    : answers;
}

/** @returns Null when it was done. */
function problemWith(
  table: GameTable,
  playerId: PlayerId,
  message: unknown,
  now: number,
): NotDoneMessage | null {
  const person = table.people.find((one) => one.playerId === playerId);
  return person !== undefined && isGuestMessage(message)
    ? problemOf(table, person, message, now)
    : notDone(NotDoneStatus.NotUnderstood);
}

function problemOf(
  table: GameTable,
  person: TablePerson,
  message: GuestMessage,
  now: number,
): NotDoneMessage | null {
  if (message.type === GuestMessageType.Vote) {
    return ballotProblem(castVote(table, person.playerId, message, now));
  }
  const move =
    message.type === GuestMessageType.Response
      ? message.response
      : { kind: ACTION_OF_NAME[message.action], move: message.items };
  return moveProblem(sendMoveForTurn(person.game, move, message.turn, now));
}

function ballotProblem(
  status: ReturnType<typeof castVote>,
): NotDoneMessage | null {
  switch (status) {
    case BallotStatus.Counted:
      return null;
    case BallotStatus.NoSuchVote:
      return notDone(NotDoneStatus.TooLate);
    case BallotStatus.NotAVoter:
      return notDone(NotDoneStatus.NotUnderstood);
  }
}

function moveProblem(result: MoveResult): NotDoneMessage | null {
  switch (result.status) {
    case "Accepted":
      return null;
    case "TooLate":
      return notDone(NotDoneStatus.TooLate);
    case "Refused":
      return notDone(NotDoneStatus.Refused, result.reason);
  }
}

function notDone(
  status: NotDoneMessage["status"],
  reason: string | null = null,
): NotDoneMessage {
  return { type: HostMessageType.NotDone, status, reason };
}

function sentFactsOf(
  { timeEndsAt, ...facts }: GameFacts,
  now: number,
): SentFacts {
  return {
    ...facts,
    secondsLeft: timeEndsAt === null ? null : timeEndsAt - now,
  };
}

function sentTableOf(table: GameTable, now: number): SentTable {
  const { vote, ...facts } = tableFacts(table, now);
  if (vote === null) {
    return { ...facts, vote };
  }
  const { endsAt, ...rest } = vote;
  return { ...facts, vote: { ...rest, secondsLeft: endsAt - now } };
}
