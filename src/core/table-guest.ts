// A guest's side: it reads what the host sends into the same update a game on
// this machine gives, and writes the messages to send. It plays nothing: the
// game is on the host.
import type { Item, Response } from "mystery-game-engine";

import {
  GuestMessageType,
  HostMessageType,
  isHostMessage,
} from "./game-messages.ts";
import type { AwayChoiceName } from "./away-vote.ts";
import type { GameUpdate } from "./client-game.ts";
import type { GameFacts } from "./game-facts.ts";
import type {
  ActionNameText,
  GuestMessage,
  NotDoneMessage,
  SentFacts,
  SentTable,
  UpdateMessage,
} from "./game-messages.ts";
import type { TableFacts } from "./game-table.ts";

/** What a guest remembers. Only receiveFromHost changes it. */
export type GuestGame = {
  /** How many events the updates so far have given. */
  eventsGiven: number;
};

/** The game now, with the times on the clock of this machine. */
export type GuestUpdate = {
  readonly type: typeof HostMessageType.Update;
  readonly update: GameUpdate;
  readonly table: TableFacts;
};

/**
 * @example
 * const guest = openGuest(); // every event of the first update is new
 */
export function openGuest(): GuestGame {
  return { eventsGiven: 0 };
}

/**
 * @example
 * const news = receiveFromHost(guest, JSON.parse(text), now);
 * if (news?.type === HostMessageType.Update) draw(news.update);
 *
 * @param message Anything that came from the host.
 * @param now On the clock of this machine.
 * @returns Null when it is not a message of the host.
 */
export function receiveFromHost(
  guest: GuestGame,
  message: unknown,
  now: number,
): GuestUpdate | NotDoneMessage | null {
  if (!isHostMessage(message)) {
    return null;
  }
  return message.type === HostMessageType.NotDone
    ? message
    : guestUpdateOf(guest, message, now);
}

/**
 * @example
 * send(mainActionMessage(facts, ActionName.Guess, [1, 2]));
 *
 * @param facts The ones the person saw when they chose.
 */
export function mainActionMessage(
  facts: Pick<GameFacts, "turnToAct">,
  action: ActionNameText,
  items: readonly Item[],
): GuestMessage {
  const type = GuestMessageType.MainAction;
  return { type, turn: facts.turnToAct, action, items };
}

/**
 * @example
 * send(responseMessage(facts, { type: ResponseType.Skip }));
 *
 * @param facts The ones the person saw when they chose.
 */
export function responseMessage(
  facts: Pick<GameFacts, "turnToAct">,
  response: Response,
): GuestMessage {
  return { type: GuestMessageType.Response, turn: facts.turnToAct, response };
}

/**
 * @example
 * send(voteMessage(table.vote.number, AwayChoice.Wait));
 */
export function voteMessage(
  vote: number,
  choice: AwayChoiceName,
): GuestMessage {
  return { type: GuestMessageType.Vote, vote, choice };
}

function guestUpdateOf(
  guest: GuestGame,
  { type, facts, events, table }: UpdateMessage,
  now: number,
): GuestUpdate {
  const newEvents = events.slice(guest.eventsGiven);
  guest.eventsGiven = events.length;
  const update = { facts: factsAt(facts, now), events, newEvents };
  return { type, update, table: tableAt(table, now) };
}

function factsAt({ secondsLeft, ...facts }: SentFacts, now: number): GameFacts {
  return {
    ...facts,
    timeEndsAt: secondsLeft === null ? null : now + secondsLeft,
  };
}

function tableAt({ vote, ...table }: SentTable, now: number): TableFacts {
  if (vote === null) {
    return { ...table, vote };
  }
  const { secondsLeft, ...rest } = vote;
  return { ...table, vote: { ...rest, endsAt: now + secondsLeft } };
}
