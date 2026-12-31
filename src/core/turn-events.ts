// What happened in a game, as a list of events in the order they came: who
// guessed, skipped, showed or answered. It is data, not sentences, so each
// app shows it in its own way. The engine decides every outcome; this file
// only reads it from what the player may know.
import {
  FinalAnswerAction,
  FinalAnswerOutcome,
  GuessAction,
} from "mystery-game-engine";
import type {
  GuessOutcome,
  Hidden,
  Item,
  PlayedTurn,
  PlayerView,
  SubTurnView,
} from "mystery-game-engine";

export const TurnEventType = Object.freeze({
  Guessed: "Guessed",
  Skipped: "Skipped",
  Showed: "Showed",
  NobodyShowed: "NobodyShowed",
  Answered: "Answered",
  RanOutOfTime: "RanOutOfTime",
  WasAway: "WasAway",
} as const);

/** A main turn starts with a guess, which its responses follow. */
export type GuessedEvent = {
  readonly type: typeof TurnEventType.Guessed;
  readonly position: number;
  readonly items: readonly Item[];
};

export type SkippedEvent = {
  readonly type: typeof TurnEventType.Skipped;
  readonly position: number;
};

export type ShowedEvent = {
  readonly type: typeof TurnEventType.Showed;
  readonly position: number;
  /** Hidden when the player may not know it. */
  readonly item: Item | typeof Hidden;
};

/** Every other player skipped the guess. */
export type NobodyShowedEvent = {
  readonly type: typeof TurnEventType.NobodyShowed;
};

/** A main turn that is a Final Answer, with the engine's outcome. */
export type AnsweredEvent = {
  readonly type: typeof TurnEventType.Answered;
  readonly position: number;
  readonly items: readonly Item[];
  readonly outcome:
    typeof FinalAnswerOutcome.Won | typeof FinalAnswerOutcome.Lost;
};

/** A main turn that was lost when its time ended: it has no action. */
export type RanOutOfTimeEvent = {
  readonly type: typeof TurnEventType.RanOutOfTime;
  readonly position: number;
};

/** A main turn that was lost because its player was away. */
export type WasAwayEvent = {
  readonly type: typeof TurnEventType.WasAway;
  readonly position: number;
};

/**
 * What the engine writes in a turn that was lost while its player was away.
 * Its package does not export the name.
 */
const AWAY_OUTCOME = "Away";

export type TurnEvent =
  | GuessedEvent
  | SkippedEvent
  | ShowedEvent
  | NobodyShowedEvent
  | AnsweredEvent
  | RanOutOfTimeEvent
  | WasAwayEvent;

/** An item another player showed, and who. */
export type ShownItem = { readonly item: Item; readonly position: number };

/**
 * Everything that happened so far. A turn still open gives the events it has
 * already, and they stay the same when it ends: so what is new is always at
 * the end of the list.
 *
 * @example
 * eventsSeenBy(view.player); // [{ type: "Guessed", position: 1, items: [2, 4] }, ...]
 */
export function eventsSeenBy({
  playedTurns,
  subTurn,
}: Pick<PlayerView, "playedTurns" | "subTurn">): readonly TurnEvent[] {
  return [...playedTurns.flatMap(eventsOfTurn), ...eventsOfOpenTurn(subTurn)];
}

/**
 * The events of one finished turn.
 *
 * @example
 * eventsOfTurn(turn).at(-1); // { type: "Showed", position: 3, item: 7 }
 */
export function eventsOfTurn(turn: PlayedTurn): readonly TurnEvent[] {
  const { action, move } = turn;
  if (action === null) {
    return [lostTurnEvent(turn)];
  }
  const position = action.actorPosition;
  const items = itemsOf(move);
  if (action.kind === GuessAction) {
    const guessed = { type: TurnEventType.Guessed, position, items };
    return [guessed, ...responseEvents(guessOutcomeOf(turn))];
  }
  const outcome = answerOutcomeOf(turn);
  return [{ type: TurnEventType.Answered, position, items, outcome }];
}

/**
 * Whether a main turn ends with this event: the next one starts another turn.
 *
 * @example
 * endsTurn({ type: "Skipped", position: 2 }); // false: somebody else responds
 */
export function endsTurn({ type }: TurnEvent): boolean {
  return type !== TurnEventType.Guessed && type !== TurnEventType.Skipped;
}

/**
 * The items shown to the player's own guesses, so far, each once for each
 * player who showed it: the only items of others the player may know.
 *
 * @example
 * itemsShownTo({ position: 1, playedTurns }); // [{ item: 4, position: 3 }]
 */
export function itemsShownTo({
  position,
  playedTurns,
}: Pick<PlayerView, "position" | "playedTurns">): readonly ShownItem[] {
  const shown = playedTurns
    .filter(
      ({ action }) =>
        action?.kind === GuessAction && action.actorPosition === position,
    )
    .map(guessOutcomeOf)
    .flatMap(shownItemIn);
  return shown.filter((each, index) => index === firstIndexOf(shown, each));
}

/** A guess still open: who guessed, and who skipped it before. */
function eventsOfOpenTurn(subTurn: SubTurnView | null): readonly TurnEvent[] {
  if (subTurn === null || subTurn.mainAction.kind !== GuessAction) {
    return [];
  }
  const guessed = {
    type: TurnEventType.Guessed,
    position: subTurn.mainAction.actorPosition,
    items: itemsOf(subTurn.mainMove),
  };
  return [guessed, ...subTurn.actedPositions.map(skipped)];
}

function lostTurnEvent({
  position,
  outcome,
}: PlayedTurn): RanOutOfTimeEvent | WasAwayEvent {
  return outcome === AWAY_OUTCOME
    ? { type: TurnEventType.WasAway, position }
    : { type: TurnEventType.RanOutOfTime, position };
}

/** An item shown ends the responses, so whoever acted before it skipped. */
function responseEvents({
  skippedBy,
  shownBy,
  shownItem,
}: GuessOutcome): readonly TurnEvent[] {
  const skips = skippedBy.map(skipped);
  if (shownBy === null || shownItem === null) {
    return [...skips, { type: TurnEventType.NobodyShowed }];
  }
  const showed = { position: shownBy, item: shownItem };
  return [...skips, { type: TurnEventType.Showed, ...showed }];
}

function skipped(position: number): SkippedEvent {
  return { type: TurnEventType.Skipped, position };
}

/** Empty when nobody showed an item. */
function shownItemIn({
  shownBy,
  shownItem,
}: GuessOutcome): readonly ShownItem[] {
  return shownBy === null || typeof shownItem !== "number"
    ? []
    : [{ item: shownItem, position: shownBy }];
}

function firstIndexOf(
  shown: readonly ShownItem[],
  searched: ShownItem,
): number {
  return shown.findIndex(
    ({ item, position }) =>
      item === searched.item && position === searched.position,
  );
}

/**
 * The items of a move the engine accepted. It gives every move back as it
 * got it, and the moves of the main actions are lists of items.
 *
 * @throws {TypeError} When it is not a list.
 */
function itemsOf(move: unknown): readonly Item[] {
  if (!Array.isArray(move)) {
    const received = JSON.stringify(move);
    throw new TypeError(
      `the move has no items: expected a list, got ${received}`,
    );
  }
  return move;
}

/** Only for a turn whose action is a guess. */
function guessOutcomeOf({ outcome }: PlayedTurn): GuessOutcome {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- GuessAction gives only this outcome
  return outcome as GuessOutcome;
}

/** @throws {Error} When the outcome is not one of a Final Answer. */
function answerOutcomeOf({
  action,
  outcome,
}: PlayedTurn): AnsweredEvent["outcome"] {
  const { Won, Lost } = FinalAnswerOutcome;
  if (
    action?.kind !== FinalAnswerAction ||
    (outcome !== Won && outcome !== Lost)
  ) {
    const received = JSON.stringify(outcome);
    throw new Error(
      `the turn has no known main action: expected a guess or an answer, got ${received}`,
    );
  }
  return outcome;
}
