// Plays a game for one person, and prints nothing: it starts the game, sends
// the moves, and says what came of each one and what is new. The bots act
// inside the engine. The time and the seed come in as parameters; the engine
// judges every move.
import {
  isInvalid,
  sendMove,
  startGameSession,
  viewFor,
} from "mystery-game-engine";
import type {
  GameSession,
  GameSettings,
  Invalid,
  PlayerId,
  SessionView,
} from "mystery-game-engine";

import { factsOf, turnToActIn } from "./game-facts.ts";
import { TurnEventType, eventsSeenBy } from "./turn-events.ts";
import type { GameFacts } from "./game-facts.ts";
import type { GuessedEvent, TurnEvent } from "./turn-events.ts";

/** A game being played. The functions of this file change it. */
export type ClientGame = {
  /** It holds the hidden sets: only debugging may look inside. */
  readonly session: GameSession;
  readonly playerId: PlayerId;
  /** The turn the last update asked this person to act in, or null. */
  turnToAct: number | null;
  /** How many events the updates so far have given. */
  eventsGiven: number;
};

/** The game as it is now. */
export type GameUpdate = {
  readonly facts: GameFacts;
  /** Everything that happened, for an app that draws the whole game. */
  readonly events: readonly TurnEvent[];
  /** The last of them: what no update gave before. */
  readonly newEvents: readonly TurnEvent[];
};

export const MoveStatus = Object.freeze({
  Accepted: "Accepted",
  Refused: "Refused",
  TooLate: "TooLate",
} as const);

export type MoveResult =
  | {
      readonly status: typeof MoveStatus.Accepted;
      readonly update: GameUpdate;
    }
  /** Nothing changed: the person can try again. */
  | {
      readonly status: typeof MoveStatus.Refused;
      /** The engine's. */
      readonly reason: string;
    }
  /** The move was not sent: the engine has already played that turn. */
  | {
      readonly status: typeof MoveStatus.TooLate;
      readonly update: GameUpdate;
    };

/**
 * @example
 * const game = startClientGame(matchGame("ana", sizes, blocks), "ana", now, seed);
 *
 * @param playerId One of the settings.
 * @param now In seconds, as every other time.
 * @param seed 64 characters, each one from 0 to 9 or from a to f, from a
 *   secure random source and secret (D124, D125).
 * @returns Invalid with the engine's reason: there is no game.
 */
export function startClientGame(
  settings: GameSettings,
  playerId: PlayerId,
  now: number,
  seed: string,
): ClientGame | Invalid {
  const session = startGameSession(settings, now, seed);
  if (isInvalid(session)) {
    return session;
  }
  return gameOf(session, playerId, now);
}

/**
 * A game of a session that is there already.
 *
 * @example
 * gameOf(session, "ana", now);
 *
 * @returns Invalid when the player is not in it.
 */
export function gameOf(
  session: GameSession,
  playerId: PlayerId,
  now: number,
): ClientGame | Invalid {
  const view = viewFor(session, playerId, now);
  return isInvalid(view)
    ? view
    : { session, playerId, turnToAct: turnToActIn(view), eventsGiven: 0 };
}

/**
 * The same game for one more of its players: each person has their own view,
 * their own moves and their own new events. Somebody who comes back joins
 * again, and their first update has every event so far.
 *
 * @example
 * const evaGame = joinClientGame(game, "eva", now);
 *
 * @param playerId One of the settings.
 * @returns Invalid with the engine's reason when the player is not in it.
 */
export function joinClientGame(
  { session }: ClientGame,
  playerId: PlayerId,
  now: number,
): ClientGame | Invalid {
  return gameOf(session, playerId, now);
}

/**
 * The game now: right after the start, and when the time to act ended. The
 * engine then plays the turn first (D91).
 *
 * @example
 * lookAtGame(game, now).facts.playerSet; // [3, 7]
 */
export function lookAtGame(game: ClientGame, now: number): GameUpdate {
  return updateFrom(game, viewOf(game, now));
}

/**
 * Sends one move. A move is for the turn that the person saw: when that turn
 * is over, because its time ended, it is not sent, so it can never count for a
 * later one. The check and the move use the same `now`, so the time cannot end
 * in between.
 *
 * @example
 * sendClientMove(game, { kind: GuessAction, move: [1, 2] }, now).status; // "Accepted"
 *
 * @param move A main action, or a response: the engine checks it.
 */
export function sendClientMove(
  game: ClientGame,
  move: unknown,
  now: number,
): MoveResult {
  return sendMoveForTurn(game, move, game.turnToAct, now);
}

/**
 * Sends one move for a turn that the person saw somewhere else, such as on
 * another machine.
 *
 * @example
 * sendMoveForTurn(game, move, facts.turnToAct, now);
 *
 * @param turn GameFacts.turnToAct as the person saw it.
 */
export function sendMoveForTurn(
  game: ClientGame,
  move: unknown,
  turn: number | null,
  now: number,
): MoveResult {
  const current = viewOf(game, now);
  if (turn !== null && turn !== turnToActIn(current)) {
    return { status: MoveStatus.TooLate, update: updateFrom(game, current) };
  }
  const view = sendMove(game.session, game.playerId, move, now);
  if (isInvalid(view)) {
    return { status: MoveStatus.Refused, reason: view.reason };
  }
  return { status: MoveStatus.Accepted, update: updateFrom(game, view) };
}

/** Gives each event as new only once. */
function updateFrom(game: ClientGame, view: SessionView): GameUpdate {
  const update = updateSince(view, game.eventsGiven);
  game.eventsGiven = update.events.length;
  game.turnToAct = turnToActIn(view);
  return update;
}

/**
 * @example
 * updateSince(view, 0).newEvents; // every event so far
 *
 * @param eventsGiven How many events are not new.
 */
export function updateSince(
  view: SessionView,
  eventsGiven: number,
): GameUpdate {
  const events = eventsSeenBy(view.player);
  const newEvents = events.slice(eventsGiven);
  return { facts: factsOf(view, openGuess(view, events)), events, newEvents };
}

/**
 * What the engine shows this person now. Unlike lookAtGame, it leaves the new
 * events for later.
 *
 * @example
 * viewOf(game, now).isPaused; // false
 */
export function viewOf(
  { session, playerId }: ClientGame,
  now: number,
): SessionView {
  const view = viewFor(session, playerId, now);
  if (isInvalid(view)) {
    throw new Error(`the player has no view: ${view.reason}`);
  }
  return view;
}

/** @returns Null when this player has no guess to respond to. */
function openGuess(
  { player }: SessionView,
  events: readonly TurnEvent[],
): GuessedEvent | null {
  if (player.allowedMoves === null) {
    return null;
  }
  return (
    events.findLast((event) => event.type === TurnEventType.Guessed) ?? null
  );
}
