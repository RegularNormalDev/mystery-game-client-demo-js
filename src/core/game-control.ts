// What an app does with a game besides playing it: stopping and going on,
// applying a time limit when nobody asks, and saying who plays each seat now.
// The engine decides what each call does and refuses; the app decides when to
// make it. After a call, look at the game to see what it changed.
import {
  markAway,
  markPresent,
  pause,
  reclaimSeat,
  replaceWithBot,
  resume,
  tick,
} from "mystery-game-engine";
import type { Check, PlayerId } from "mystery-game-engine";

import type { ClientGame } from "./client-game.ts";

/**
 * Stops the time. Until the game is resumed nobody can act, and no bot plays.
 *
 * @example
 * pauseGame(game, now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when the game is over or already
 *   paused.
 */
export function pauseGame({ session }: ClientGame, now: number): Check {
  return pause(session, now);
}

/**
 * Goes on with the time that was left.
 *
 * @example
 * resumeGame(game, now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when the game is over or not
 *   paused, or when every player is away.
 */
export function resumeGame({ session }: ClientGame, now: number): Check {
  return resume(session, now);
}

/**
 * Applies a time limit that has ended, when nobody sends or asks anything: for
 * the timer of an app that plays for several people.
 *
 * @example
 * if (tickGame(game, now)) lookAtGame(game, now); // the turn is over
 *
 * @returns True when something changed, for everyone in the game.
 */
export function tickGame({ session }: ClientGame, now: number): boolean {
  return tick(session, now);
}

/**
 * This player does not play now, for any reason: their main turns are lost at
 * once, and the engine responds for them. When every player is away, the game
 * pauses by itself.
 *
 * To let the others choose what to do, pause first: in a running game a player
 * who must act loses that turn at once.
 *
 * @example
 * markPlayerAway(game, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when they are not present.
 */
export function markPlayerAway(
  { session }: ClientGame,
  playerId: PlayerId,
  now: number,
): Check {
  return markAway(session, playerId, now);
}

/**
 * This player is back. A paused game stays paused.
 *
 * @example
 * markPlayerPresent(game, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when they are not away.
 */
export function markPlayerPresent(
  { session }: ClientGame,
  playerId: PlayerId,
  now: number,
): Check {
  return markPresent(session, playerId, now);
}

/**
 * A bot plays for this player until they take their seat back.
 *
 * @example
 * replacePlayerWithBot(game, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when a bot already does.
 */
export function replacePlayerWithBot(
  { session }: ClientGame,
  playerId: PlayerId,
  now: number,
): Check {
  return replaceWithBot(session, playerId, now);
}

/**
 * This player takes their seat back from a bot. What the bot did stays.
 *
 * @example
 * reclaimPlayerSeat(game, "eva", now).status; // "Valid"
 *
 * @returns Invalid with the engine's reason when no bot plays it.
 */
export function reclaimPlayerSeat(
  { session }: ClientGame,
  playerId: PlayerId,
  now: number,
): Check {
  return reclaimSeat(session, playerId, now);
}
