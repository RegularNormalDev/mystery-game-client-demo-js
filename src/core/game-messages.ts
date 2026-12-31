// What the machine that plays the game (the host) and the other ones (the
// guests) send each other. A message is plain data, ready for JSON.stringify.
// How it travels is up to the app. A guest never gets a hidden set: an update
// has only what its player may know.
import {
  FinalAnswerAction,
  FinalAnswerOutcome,
  GuessAction,
  Hidden,
  PlayerStatus,
  ResponseType,
  SeatState,
} from "mystery-game-engine";
import type { Item, Response } from "mystery-game-engine";

import { AwayChoice } from "./away-vote.ts";
import {
  anyOf,
  isAnything,
  isFlag,
  isNumber,
  isText,
  listOf,
  oneOf,
  orNull,
  shape,
} from "./message-checks.ts";
import { TurnEventType } from "./turn-events.ts";
import type { AwayChoiceName } from "./away-vote.ts";
import type { GameFacts } from "./game-facts.ts";
import type { TableFacts } from "./game-table.ts";
import type { FormCheck } from "./message-checks.ts";
import type {
  AnsweredEvent,
  GuessedEvent,
  NobodyShowedEvent,
  RanOutOfTimeEvent,
  ShowedEvent,
  SkippedEvent,
  TurnEvent,
  WasAwayEvent,
} from "./turn-events.ts";

/** The names of the main actions: the actions themselves cannot be sent. */
export const ActionName = Object.freeze({
  Guess: "GuessAction",
  FinalAnswer: "FinalAnswerAction",
} as const);

export type ActionNameText = (typeof ActionName)[keyof typeof ActionName];

export const GuestMessageType = Object.freeze({
  MainAction: "MainAction",
  Response: "Response",
  Vote: "Vote",
} as const);

/** What a guest sends. */
export type GuestMessage =
  | {
      readonly type: typeof GuestMessageType.MainAction;
      /** The turn the guest saw (GameFacts.turnToAct). */
      readonly turn: number | null;
      readonly action: ActionNameText;
      readonly items: readonly Item[];
    }
  | {
      readonly type: typeof GuestMessageType.Response;
      readonly turn: number | null;
      readonly response: Response;
    }
  | {
      readonly type: typeof GuestMessageType.Vote;
      /** The number of the vote the guest saw. */
      readonly vote: number;
      readonly choice: AwayChoiceName;
    };

export const HostMessageType = Object.freeze({
  Update: "Update",
  NotDone: "NotDone",
} as const);

export const NotDoneStatus = Object.freeze({
  /** The engine refused the move. */
  Refused: "Refused",
  /** The turn or the vote was over. */
  TooLate: "TooLate",
  /** It is not a message of this file, or not one this player can send. */
  NotUnderstood: "NotUnderstood",
} as const);

/**
 * Machines do not have the same clock, so a message says how many seconds are
 * left, and each machine works out when that ends.
 */
type TimeLeft = { readonly secondsLeft: number | null };

export type SentFacts = Omit<GameFacts, "timeEndsAt"> & TimeLeft;

type Vote = NonNullable<TableFacts["vote"]>;
export type SentVote = Omit<Vote, "endsAt"> & { readonly secondsLeft: number };
export type SentTable = Omit<TableFacts, "vote"> & {
  readonly vote: SentVote | null;
};

/** The game as one guest may see it: all of it, so a lost one does no harm. */
export type UpdateMessage = {
  readonly type: typeof HostMessageType.Update;
  readonly facts: SentFacts;
  readonly events: readonly TurnEvent[];
  readonly table: SentTable;
};

/** The answer to a message that changed nothing. */
export type NotDoneMessage = {
  readonly type: typeof HostMessageType.NotDone;
  readonly status: (typeof NotDoneStatus)[keyof typeof NotDoneStatus];
  /** The engine's, or null. */
  readonly reason: string | null;
};

/** What the host sends to one guest. */
export type HostMessage = UpdateMessage | NotDoneMessage;

const isItems = listOf(isNumber);
const isTurn = orNull(isNumber);
const isChoice = oneOf(Object.values(AwayChoice));

/** A Skip has no item; the engine checks the item of a Show. */
const isResponse = anyOf<Response>(
  shape<{ type: typeof ResponseType.Show; item: Item }>({
    type: oneOf([ResponseType.Show]),
    item: isNumber,
  }),
  shape<{ type: typeof ResponseType.Skip }>({
    type: oneOf([ResponseType.Skip]),
  }),
);

/**
 * Whether this is a message of a guest. It checks only the form: the engine
 * still judges the move.
 *
 * @example
 * isGuestMessage(JSON.parse(text)); // false for anything else
 */
export const isGuestMessage: FormCheck<GuestMessage> = anyOf<GuestMessage>(
  shape<Extract<GuestMessage, { type: "MainAction" }>>({
    type: oneOf([GuestMessageType.MainAction]),
    turn: isTurn,
    action: oneOf(Object.values(ActionName)),
    items: isItems,
  }),
  shape<Extract<GuestMessage, { type: "Response" }>>({
    type: oneOf([GuestMessageType.Response]),
    turn: isTurn,
    response: isResponse,
  }),
  shape<Extract<GuestMessage, { type: "Vote" }>>({
    type: oneOf([GuestMessageType.Vote]),
    vote: isNumber,
    choice: isChoice,
  }),
);

const isTurnEvent = anyOf<TurnEvent>(
  shape<GuessedEvent>({
    type: oneOf([TurnEventType.Guessed]),
    position: isNumber,
    items: isItems,
  }),
  shape<SkippedEvent>({
    type: oneOf([TurnEventType.Skipped]),
    position: isNumber,
  }),
  shape<ShowedEvent>({
    type: oneOf([TurnEventType.Showed]),
    position: isNumber,
    item: anyOf<ShowedEvent["item"]>(isNumber, oneOf([Hidden])),
  }),
  shape<NobodyShowedEvent>({ type: oneOf([TurnEventType.NobodyShowed]) }),
  shape<AnsweredEvent>({
    type: oneOf([TurnEventType.Answered]),
    position: isNumber,
    items: isItems,
    outcome: oneOf([FinalAnswerOutcome.Won, FinalAnswerOutcome.Lost]),
  }),
  shape<RanOutOfTimeEvent>({
    type: oneOf([TurnEventType.RanOutOfTime]),
    position: isNumber,
  }),
  shape<WasAwayEvent>({
    type: oneOf([TurnEventType.WasAway]),
    position: isNumber,
  }),
);

type Facts<Name extends keyof GameFacts> = NonNullable<GameFacts[Name]>;
type EachOf<List> = List extends readonly (infer Each)[] ? Each : never;

const isPartition = shape<Facts<"partition">>({
  globalItemSet: isItems,
  subsets: listOf(
    shape<EachOf<Facts<"partition">["subsets"]>>({
      kind: isText,
      items: isItems,
      ownerPosition: orNull(isNumber),
    }),
  ),
  remainingItemSet: isItems,
});

const isSentFacts = shape<SentFacts>({
  position: isNumber,
  players: listOf(
    shape<EachOf<Facts<"players">>>({
      position: isNumber,
      status: oneOf(Object.values(PlayerStatus)),
    }),
  ),
  globalItemSet: isItems,
  playerSet: isItems,
  finalAnswerSetSize: isNumber,
  shownToYou: listOf(
    shape<EachOf<Facts<"shownToYou">>>({ item: isNumber, position: isNumber }),
  ),
  positionsToAct: isItems,
  turnToAct: isTurn,
  seatStates: listOf(
    shape<EachOf<Facts<"seatStates">>>({
      position: isNumber,
      state: oneOf(Object.values(SeatState)),
    }),
  ),
  guessToRespondTo: orNull(
    shape<Facts<"guessToRespondTo">>({ position: isNumber, items: isItems }),
  ),
  allowedMoves: orNull(listOf(isAnything)),
  secondsLeft: orNull(isNumber),
  isPaused: isFlag,
  remainingTime: orNull(isNumber),
  isGameOver: isFlag,
  winner: orNull(
    shape<Facts<"winner">>({ position: isNumber, answered: isFlag }),
  ),
  finalAnswerSet: orNull(isItems),
  partition: orNull(isPartition),
});

const isSentTable = shape<SentTable>({
  vote: orNull(
    shape<SentVote>({
      number: isNumber,
      position: isNumber,
      secondsLeft: isNumber,
      voters: isItems,
      voted: isItems,
    }),
  ),
  lastResult: orNull(
    shape<NonNullable<TableFacts["lastResult"]>>({
      number: isNumber,
      position: isNumber,
      choice: isChoice,
    }),
  ),
  waitingFor: isItems,
  isPausedByApp: isFlag,
});

/**
 * Whether this is a message of the host.
 *
 * @example
 * isHostMessage(JSON.parse(text)); // false for anything else
 */
export const isHostMessage: FormCheck<HostMessage> = anyOf<HostMessage>(
  shape<UpdateMessage>({
    type: oneOf([HostMessageType.Update]),
    facts: isSentFacts,
    events: listOf(isTurnEvent),
    table: isSentTable,
  }),
  shape<NotDoneMessage>({
    type: oneOf([HostMessageType.NotDone]),
    status: oneOf(Object.values(NotDoneStatus)),
    reason: orNull(isText),
  }),
);

/** The engine's action that each name stands for. */
export const ACTION_OF_NAME = Object.freeze({
  [ActionName.Guess]: GuessAction,
  [ActionName.FinalAnswer]: FinalAnswerAction,
});
