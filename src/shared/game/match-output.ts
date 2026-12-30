// Plain-text formatting of a match's turns, from the events of the core.
import { Hidden, TurnEventType } from "../../core/client-core.ts";
import type {
  AnsweredEvent,
  GameFacts,
  GuessedEvent,
  ShownItem,
  TurnEvent,
} from "../../core/client-core.ts";

import { FinalAnswerOutcome } from "mystery-game-engine";
import { formatItems } from "../view/formatting.ts";
import { outOfTimeLine } from "./session-game.ts";
import { guessSteps, verdictStep } from "./turn-report.ts";
import { text } from "../view/texts.ts";
import type { TurnReport } from "./turn-report.ts";
import type { ShownRow } from "../menu/game-box.ts";

/**
 * One turn, as the player who looks at it may know it: its line, and with
 * animation its head and its steps, revealed one by one.
 *
 * @example
 * reportTurn(events, facts).line; // "Player 1 guesses 1 2 3: player 2 shows 3"
 *
 * @param events Of this turn. A guess still open has only the skips so far.
 * @param facts Only the client's position is read.
 */
export function reportTurn(
  events: readonly TurnEvent[],
  facts: Pick<GameFacts, "position">,
): TurnReport {
  const viewer = facts.position;
  const [first, ...responses] = events;
  switch (first?.type) {
    case TurnEventType.Guessed:
      return reportGuess(first, responses, viewer);
    case TurnEventType.Answered:
      return reportAnswer(first, viewer);
    case TurnEventType.RanOutOfTime:
      return { line: outOfTimeLine(first.position), head: null, steps: [] };
    default:
      throw new Error(
        `a turn starts with a main action: got ${JSON.stringify(first)}`,
      );
  }
}

function reportGuess(
  guessed: GuessedEvent,
  responses: readonly TurnEvent[],
  viewer: number,
): TurnReport {
  const { position } = guessed;
  const items = formatItems(guessed.items);
  return {
    line: text("match.guessTurn", {
      position,
      items,
      responses: formatResponses(responses).join(", "),
    }),
    head: text("play.guessHead", { position, items }),
    deciding: decidingOf(position, viewer),
    steps: guessSteps(responses, viewer),
  };
}

function reportAnswer(answered: AnsweredEvent, viewer: number): TurnReport {
  const { position, outcome } = answered;
  const items = formatItems(answered.items);
  return {
    line: text("match.answerTurn", { position, items, outcome }),
    head: text("play.answerHead", { position, items }),
    deciding: decidingOf(position, viewer),
    steps: [verdictStep(outcome === FinalAnswerOutcome.Won, outcome)],
  };
}

/**
 * @param actor Who played the main action.
 * @param viewer The client's position.
 * @returns What a bot's turn says while it decides; null for
 *   the client's own.
 */
function decidingOf(actor: number, viewer: number): string | null {
  return actor === viewer ? null : text("play.deciding", { position: actor });
}

function formatResponses(responses: readonly TurnEvent[]): readonly string[] {
  return responses.flatMap((event) => {
    if (event.type === TurnEventType.Skipped) {
      return [text("match.skips", { position: event.position })];
    }
    if (event.type !== TurnEventType.Showed) {
      return [];
    }
    const { position, item } = event;
    const key = item === Hidden ? "match.showsHidden" : "match.shows";
    return [text(key, { position, item })];
  });
}

/**
 * The items shown to the client's own guesses, for the reminder.
 *
 * @example
 * formatShownToYou(facts.shownToYou); // ["4 by player 3", "1 by player 1"]
 */
export function formatShownToYou(
  shown: readonly ShownItem[],
): readonly string[] {
  return shown.map(({ item, position }) =>
    text("match.shownBy", { item, position }),
  );
}

/**
 * What shownToYou says, by player: who showed which items, in the order of
 * the positions.
 *
 * @example
 * shownByPlayer(facts.shownToYou); // [{ position: 2, items: [4, 7] }, { position: 3, items: [1] }]
 */
export function shownByPlayer(
  shown: readonly ShownItem[],
): readonly ShownRow[] {
  const byPosition = new Map<number, number[]>();
  for (const { item, position } of shown) {
    byPosition.set(position, [...(byPosition.get(position) ?? []), item]);
  }
  return [...byPosition]
    .map(([position, items]) => ({ position, items }))
    .sort((a, b) => a.position - b.position);
}
