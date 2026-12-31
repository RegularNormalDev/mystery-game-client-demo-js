// Plays one game for one person, and prints nothing: it starts the game,
// sends the moves, and says what came of each one and what is new. The bots
// act inside the engine, so whenever the game is not over, the person must
// act. The time and the seed come in as parameters; the engine judges every
// move.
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
  SessionView,
} from "mystery-game-engine";

import { factsOf } from "./game-facts.ts";
import { TurnEventType, eventsSeenBy } from "./turn-events.ts";
import type { GameFacts } from "./game-facts.ts";
import type { GuessedEvent, TurnEvent } from "./turn-events.ts";

/** A game being played. The functions of this file change it. */
export type ClientGame = {
  /** It holds the hidden sets: only debugging may look inside. */
  readonly session: GameSession;
  readonly playerId: string;
  /** When the time to act ends, as the last update said. */
  timeEndsAt: number | null;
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
  playerId: string,
  now: number,
  seed: string,
): ClientGame | Invalid {
  const session = startGameSession(settings, now, seed);
  if (isInvalid(session)) {
    return session;
  }
  const view = viewFor(session, playerId, now);
  if (isInvalid(view)) {
    return view;
  }
  return { session, playerId, timeEndsAt: view.timeEndsAt, eventsGiven: 0 };
}

/**
 * The game now: right after the start, and when the time to act ended. The
 * engine then plays the turn first (D91).
 *
 * @example
 * lookAtGame(game, now).facts.playerSet; // [3, 7]
 */
export function lookAtGame(game: ClientGame, now: number): GameUpdate {
  const view = viewFor(game.session, game.playerId, now);
  if (isInvalid(view)) {
    throw new Error(`the player has no view: ${view.reason}`);
  }
  return updateFrom(game, view);
}

/**
 * Sends one move. The check of the time and the move use the same `now`, so
 * the time cannot end in between.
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
  if (game.timeEndsAt !== null && now >= game.timeEndsAt) {
    return { status: MoveStatus.TooLate, update: lookAtGame(game, now) };
  }
  const view = sendMove(game.session, game.playerId, move, now);
  if (isInvalid(view)) {
    return { status: MoveStatus.Refused, reason: view.reason };
  }
  return { status: MoveStatus.Accepted, update: updateFrom(game, view) };
}

/** Gives each event as new only once. */
function updateFrom(game: ClientGame, view: SessionView): GameUpdate {
  const events = eventsSeenBy(view.player);
  const newEvents = events.slice(game.eventsGiven);
  game.eventsGiven = events.length;
  game.timeEndsAt = view.timeEndsAt;
  return { facts: factsOf(view, openGuess(view, events)), events, newEvents };
}

/** @returns Null when no guess waits for a response. */
function openGuess(
  { player }: SessionView,
  events: readonly TurnEvent[],
): GuessedEvent | null {
  if (player.subTurn === null) {
    return null;
  }
  return (
    events.findLast((event) => event.type === TurnEventType.Guessed) ?? null
  );
}
