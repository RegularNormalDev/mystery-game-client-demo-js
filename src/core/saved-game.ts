// A game as plain data, so an app can write it down and go on later, here or
// on another machine. The engine makes and checks the data; the app keeps it.
import {
  engineRegistry,
  exportLog,
  exportSession,
  isInvalid,
  restoreSession,
} from "mystery-game-engine";
import type {
  Invalid,
  PlayerId,
  ReplayLog,
  Snapshot,
} from "mystery-game-engine";

import { gameOf } from "./client-game.ts";
import type { ClientGame } from "./client-game.ts";

/**
 * It has every hidden set and the seed: never show it to a player before the
 * game is over.
 */
export type SavedGame = {
  readonly snapshot: Snapshot;
  /** To show the game again. Null when it came back without its log. */
  readonly log: ReplayLog | null;
};

/**
 * The game as it is now. It goes on after this, and is not paused by it.
 *
 * @example
 * JSON.stringify(saveClientGame(game, now));
 */
export function saveClientGame(
  { session }: ClientGame,
  now: number,
): SavedGame {
  // The snapshot first: it can notice that a time limit has ended, and then
  // the log has that too.
  const snapshot = exportSession(session, now);
  return { snapshot, log: exportLog(session) };
}

/**
 * The same game again. An unfinished one is paused, so that everybody can come
 * back first: go on with resumeGame. Its first update has every event so far.
 *
 * @example
 * const game = restoreClientGame(JSON.parse(text), "ana", now);
 *
 * @param playerId One of the game. The others join it (joinClientGame).
 * @returns Invalid with the engine's reason: there is no game.
 */
export function restoreClientGame(
  { snapshot, log }: SavedGame,
  playerId: PlayerId,
  now: number,
): ClientGame | Invalid {
  const session = restoreSession(snapshot, engineRegistry(), log);
  return isInvalid(session) ? session : gameOf(session, playerId, now);
}
