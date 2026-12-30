// What the flows with a guess have in common: their menu settings, and what
// is printed about the guess and its responses, from what the engine shows.
import { Hidden, TurnEventType } from "../../core/client-core.ts";
import type {
  GameUpdate,
  ShowedEvent,
  TurnEvent,
} from "../../core/client-core.ts";
import type { Item, ItemSubset } from "mystery-game-engine";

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

/** Who showed an item, and which one: null for both when everyone skipped. */
type Shown = {
  readonly shownBy: number | null;
  readonly shownItem: ShowedEvent["item"] | null;
};

/**
 * @example
 * shownIn(events); // { shownBy: 2, shownItem: 7 }
 *
 * @param events Of one guess.
 */
export function shownIn(events: readonly TurnEvent[]): Shown {
  const showed = events.find((event) => event.type === TurnEventType.Showed);
  return {
    shownBy: showed?.position ?? null,
    shownItem: showed?.item ?? null,
  };
}

/**
 * @example
 * formatShown(2, 7); // "Shown: 7 by player 2"
 *
 * @param shownBy Null when everyone skipped.
 * @param shownItem Hidden when the client may not know it.
 */
export function formatShown(
  shownBy: Shown["shownBy"],
  shownItem: Shown["shownItem"],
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
 * await reportGuessGameEnd(end, context);
 *
 * @param end The last update: the game is over, with its sets.
 */
export async function reportGuessGameEnd(
  end: GameUpdate,
  context: CommandContext,
): Promise<void> {
  const { shownBy, shownItem } = shownIn(end.events);
  const shown = formatShown(shownBy, shownItem);
  await printParagraph(
    [...formatSets(revealed(end.facts.partition)), shown],
    context,
  );
  context.debugLog("play.end", { shownBy, shownItem });
}
