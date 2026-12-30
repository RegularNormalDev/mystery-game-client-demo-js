// What the flows with a guess have in common: their menu settings, and what
// is printed about the guess and its responses, from what the engine shows.
import { GuessAction, Hidden } from "mystery-game-engine";
import type {
  GuessOutcome,
  Item,
  ItemSubset,
  PlayedTurn,
  SessionView,
} from "mystery-game-engine";

import {
  DEBUG_FIELD,
  FINAL_ANSWER_SET_FIELD,
  GLOBAL_FIELD,
  PLAYER_SET_FIELD,
  PLAYERS_FIELD,
  POSITION_FIELD,
  SEED_FIELD,
} from "../menu/flow-screen.ts";
import { printParagraph } from "./turn-report.ts";
import { formatItems } from "../view/formatting.ts";
import { text } from "../view/texts.ts";
import type { CommandContext } from "../../program/commands.ts";
import { entryAt } from "../entry-at.ts";
import { revealed } from "./session-game.ts";

/** The sets as they are printed. */
export type GameSets = {
  readonly subsets: readonly Pick<ItemSubset, "ownerPosition" | "items">[];
  readonly remainingItemSet: readonly Item[];
};

/** The sizes a flow with a guess offers in the menu. */
export const GAME_SIZE_FIELDS = [
  GLOBAL_FIELD,
  PLAYERS_FIELD,
  FINAL_ANSWER_SET_FIELD,
  PLAYER_SET_FIELD,
];

/**
 * The settings the three practices share in How to play. A seat that does
 * not fit a practice is refused by it.
 */
export const TUTORIAL_FIELDS = [
  ...GAME_SIZE_FIELDS,
  POSITION_FIELD,
  SEED_FIELD,
  DEBUG_FIELD,
];

/**
 * What is to be guessed, what each player holds and what was not distributed.
 *
 * @example
 * formatSets(partition); // ["Final Answer Set: 5", "Player 1 set: 3 7", ..., "Remaining Item Set: 2"]
 *
 * @param partition Its first subset is the Final Answer Set.
 */
export function formatSets(partition: GameSets): readonly string[] {
  const [, ...playerSets] = partition.subsets;
  const finalAnswer = text("finalAnswer.answerSet", {
    items: formatItems(entryAt(partition.subsets, 0).items),
  });
  const held = playerSets.map(({ ownerPosition, items }) =>
    text("play.playerSet", {
      position: ownerPosition,
      items: formatItems(items),
    }),
  );
  const remaining = formatItems(partition.remainingItemSet);
  return [finalAnswer, ...held, text("play.remaining", { items: remaining })];
}

/**
 * @example
 * formatShown(2, 7); // "Shown: 7 by player 2"
 *
 * @param shownBy Null when everyone skipped.
 * @param shownItem Hidden when the client may not know it.
 */
export function formatShown(
  shownBy: number | null,
  shownItem: GuessOutcome["shownItem"],
): string {
  if (shownBy === null) {
    return text("play.shownNothing");
  }
  if (shownItem === Hidden) {
    return text("guessingResponse.shownHidden", { player: shownBy });
  }
  return text("play.shown", { item: shownItem, player: shownBy });
}

/**
 * The sets of the bots stay hidden until here, and the shown item too unless
 * the client may know it.
 *
 * @example
 * await reportGuessGameEnd(lastView, context);
 *
 * @param view The last one: the game is over, with its sets.
 */
export async function reportGuessGameEnd(
  view: SessionView,
  context: CommandContext,
): Promise<void> {
  const turn = entryAt(view.player.playedTurns, 0);
  const { shownBy, shownItem } = guessOutcomeOf(turn);
  const shown = formatShown(shownBy, shownItem);
  await printParagraph(
    [...formatSets(revealed(view.partition)), shown],
    context,
  );
  context.debugLog("play.end", { shownBy, shownItem });
}

/**
 * What a guess got back. The engine does not say what the outcome of a turn
 * is, as each action gives its own, so the action is checked first.
 *
 * @example
 * guessOutcomeOf(turn).shownBy; // 3
 *
 * @throws {Error} When the turn is not a guess.
 */
export function guessOutcomeOf({ action, outcome }: PlayedTurn): GuessOutcome {
  if (action?.kind !== GuessAction) {
    const received = JSON.stringify(outcome);
    throw new Error(`the turn is not a guess: expected one, got ${received}`);
  }
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- GuessAction gives only this outcome
  return outcome as GuessOutcome;
}
