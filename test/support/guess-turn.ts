// A finished guess, as the engine gives it, for the tests that print one.
import { GuessAction } from "mystery-game-engine";
import { eventsOfTurn } from "../../src/core/client-core.ts";
import type { GuessOutcome, PlayedTurn } from "mystery-game-engine";
import type { TurnEvent } from "../../src/core/client-core.ts";

/** Who responded to a guess, and with what. */
export type Responses = Pick<
  GuessOutcome,
  "skippedBy" | "shownBy" | "shownItem"
>;

/**
 * @example
 * guessTurn(2, { skippedBy: [3], shownBy: 4, shownItem: 7 }); // player 2 guesses 1 4
 */
export function guessTurn(position: number, outcome: Responses): PlayedTurn {
  return {
    position,
    action: { kind: GuessAction, actorPosition: position },
    move: [1, 4],
    outcome,
  };
}

/**
 * @example
 * responsesTo({ skippedBy: [3], shownBy: null, shownItem: null });
 * // [{ type: "Skipped", position: 3 }, { type: "NobodyShowed" }]
 */
export function responsesTo(outcome: Responses): readonly TurnEvent[] {
  return eventsOfTurn(guessTurn(1, outcome)).slice(1);
}
