// A game shown again, step by step, from its log. Each step is one thing that
// came from outside the engine, such as a move or a time limit that ended;
// what the bots did after it belongs to the same step.
import {
  engineRegistry,
  isInvalid,
  replay,
  viewFor,
} from "mystery-game-engine";
import type { Invalid, ReplayLog, SessionView } from "mystery-game-engine";

import { updateSince } from "./client-game.ts";
import { eventsSeenBy } from "./turn-events.ts";
import type { GameUpdate } from "./client-game.ts";

/**
 * How many steps the game has after its start, which is step 0.
 *
 * @example
 * replaySteps(log); // 12
 */
export function replaySteps({ events }: ReplayLog): number {
  return events.length;
}

/**
 * The game after this step, as one player saw it. Its newEvents are what this
 * step added, and at step 0 what the bots did before anybody else.
 *
 * @example
 * lookAtReplay(log, 1, 0); // the start, for the first player ID of the game
 *
 * @param log Only for the players once the game is over: it has the seed.
 * @param playerNumber 1 for the first player ID of the settings, 2 for the
 *   second one. It is not the position: a log has no IDs.
 * @param step From 0 to replaySteps(log).
 * @returns Invalid with the engine's reason, also when there is no such step
 *   or player.
 */
export function lookAtReplay(
  log: ReplayLog,
  playerNumber: number,
  step: number,
): GameUpdate | Invalid {
  const view = viewAt(log, playerNumber, step);
  if (isInvalid(view) || step === 0) {
    return isInvalid(view) ? view : updateSince(view, 0);
  }
  const before = viewAt(log, playerNumber, step - 1);
  return isInvalid(before)
    ? before
    : updateSince(view, eventsSeenBy(before.player).length);
}

function viewAt(
  log: ReplayLog,
  playerNumber: number,
  step: number,
): SessionView | Invalid {
  const session = replay(log, engineRegistry(), step);
  return isInvalid(session)
    ? session
    : viewFor(session, playerNumber, timeOf(log, step));
}

/**
 * The time of a step: at a later one, a time limit could end. A game that came
 * back has none, but it is paused, so the one before will do.
 */
function timeOf({ startedAt, events }: ReplayLog, step: number): number {
  const times = events
    .slice(0, step)
    .flatMap((event) => ("now" in event ? [event.now] : []));
  return times.at(-1) ?? startedAt;
}
