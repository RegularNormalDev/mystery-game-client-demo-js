// Plain-text formatting of the reports of guessing response rounds.
import { TurnEventType, eventsOfTurn } from "../core/client-core.ts";
import { formatSets, formatShown, shownIn } from "../shared/game/guess-game.ts";
import { formatItems, formatStatus, table } from "../shared/view/formatting.ts";
import type { GameReport, Item, PlayedTurn } from "mystery-game-engine";
import { entryAt } from "../shared/entry-at.ts";
import type { Column } from "../shared/view/formatting.ts";
import { text } from "../shared/view/texts.ts";
import type { GameSets } from "../shared/game/guess-game.ts";

/**
 * What is printed of the engine's report of one game: its only played turn
 * is the guess of the bot, with its full outcome.
 */
export type GuessingResponseReport = Pick<
  GameReport,
  "sizes" | "status" | "reason" | "playedTurns"
> & { readonly partition: GameSets | null };

const GUESSING_RESPONSE_COLUMNS: readonly Column[] = [
  [text("columns.global"), 8],
  [text("columns.finalAnswerSet"), 18],
  [text("columns.players"), 9],
  [text("columns.playerSet"), 12],
  [text("columns.status"), 11],
  [text("columns.shownBy"), 10],
  [text("columns.item"), 6],
  [text("columns.reason"), 0],
];

/**
 * The lines of the report of one game.
 *
 * @example
 * formatGuessingScenarioReport({ status: "Invalid", reason: "guess must not be empty" });
 */
export function formatGuessingScenarioReport(
  report: GuessingResponseReport,
): readonly string[] {
  if (report.partition === null || report.playedTurns === null) {
    return formatStatus(report);
  }
  const { guess, shownBy, shownItem } = guessIn(report.playedTurns);
  return [
    ...formatStatus(report),
    ...formatSets(report.partition),
    text("result.guess", { items: formatItems(guess) }),
    formatShown(shownBy, shownItem),
  ];
}

/**
 * A table with one row per game of a scale run.
 *
 * @example
 * formatGuessingResponseReport(reports);
 *
 * @returns A header line, then one line per row.
 */
export function formatGuessingResponseReport(
  reports: readonly GuessingResponseReport[],
): readonly string[] {
  const rows = reports.map(reportCells);
  return table(GUESSING_RESPONSE_COLUMNS, rows);
}

function reportCells({
  sizes,
  status,
  reason,
  playedTurns,
}: GuessingResponseReport): readonly string[] {
  const shown = playedTurns === null ? ["-", "-"] : shownCells(playedTurns);
  return [
    String(sizes.globalSize),
    String(sizes.finalAnswerSetSize),
    String(sizes.playerCount),
    String(sizes.playerSetSize),
    status,
    ...shown,
    reason ?? "",
  ];
}

/** Who showed and what, with a dash for each when nobody did. */
function shownCells(playedTurns: readonly PlayedTurn[]): readonly string[] {
  const { shownBy, shownItem } = guessIn(playedTurns);
  return [String(shownBy ?? "-"), String(shownItem ?? "-")];
}

/** The guess of the bot, who showed an item and which one. */
function guessIn(playedTurns: readonly PlayedTurn[]): {
  readonly guess: readonly Item[];
} & ReturnType<typeof shownIn> {
  const events = eventsOfTurn(entryAt(playedTurns, 0));
  const first = entryAt(events, 0);
  if (first.type !== TurnEventType.Guessed) {
    throw new Error(`expected a guess, got ${JSON.stringify(first)}`);
  }
  return { guess: first.items, ...shownIn(events) };
}
