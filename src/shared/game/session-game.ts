// Plays one game of the core on the terminal: it asks for the client's moves,
// sends them and prints what is new. The core says what came of each move,
// and the engine judges it; this file only asks and prints.
import {
  MoveStatus,
  endsTurn,
  isInvalid,
  lookAtGame,
  secondsLeft,
  sendClientMove,
  startClientGame,
} from "../../core/client-core.ts";
import { setSizesOf } from "mystery-game-engine";

import { CLIENT_ID } from "./client-games.ts";
import { TIME_UP } from "../terminal/key-terminal.ts";
import {
  NOTHING_ON_SCREEN,
  printOpenTurn,
  printParagraph,
  printReport,
} from "./turn-report.ts";
import type {
  ClientGame,
  GameFacts,
  GameSettings,
  GameUpdate,
  MoveResult,
  TurnEvent,
} from "../../core/client-core.ts";
import { printError, printWarning } from "../view/colors.ts";
import { formatItems } from "../view/formatting.ts";
import { text } from "../view/texts.ts";
import type { CommandContext, Terminal } from "../../program/commands.ts";
import type { Timer } from "../terminal/key-terminal.ts";
import type { OnScreen, TurnReport } from "./turn-report.ts";

export type GamePlay = {
  /**
   * The client's next move, null when input ended, or TIME_UP when the
   * countdown of the timer ran out first.
   */
  readonly askMove: (facts: GameFacts, timer?: Timer) => Promise<unknown>;
  /** Prints what is new in it. */
  readonly showUpdate: (update: GameUpdate) => Promise<void>;
  /** Prints, before a prompt, what is known of the turn still open. */
  readonly showOpen?: (facts: GameFacts) => Promise<void>;
  /**
   * Prints, before each prompt, what the client should not have to scroll back
   * for.
   */
  readonly remind?: (facts: GameFacts) => void;
  /** The text for a move the engine refused. */
  readonly invalidKey: string;
};

/**
 * Starts the game, or prints why the engine cannot play it.
 *
 * @example
 * const game = startGame(guessGame(CLIENT_ID, sizes), context);
 */
export function startGame(
  settings: GameSettings,
  context: CommandContext,
): ClientGame | null {
  const { seed, debugLog } = context;
  const game = startClientGame(settings, CLIENT_ID, context.now(), seed);
  if (isInvalid(game)) {
    printError(context, text("play.cannotPlay", { reason: game.reason }));
    return null;
  }
  // Only the debug lines show the hidden sets: they are for whoever debugs.
  const { subsets, remainingItemSet } = game.session.partition;
  const sizes = setSizesOf(settings);
  debugLog("play.start", { sizes, subsets, remainingItemSet });
  return game;
}

/**
 * Asks for moves until the game is over. Each prompt starts a paragraph,
 * with the reminder of the play. A move the engine refuses changes
 * nothing, so it is asked again at once, without the reminder. A move typed after the time ended is not
 * sent: the engine has already played that turn (D91). With animation, the
 * time left counts down on the prompt, and at 0 the game goes on by itself.
 *
 * @example
 * const end = await playGame(game, context, gamePlay); // null when input ended
 *
 * @returns The last update, or null when input ended.
 */
export async function playGame(
  game: ClientGame,
  context: CommandContext,
  play: GamePlay,
): Promise<GameUpdate | null> {
  let update = lookAtGame(game, context.now());
  await play.showUpdate(update);
  let changed = true;
  while (!update.facts.isGameOver) {
    const move = await askForMove(update.facts, changed, context, play);
    if (move === null) {
      return null;
    }
    const next = await answerToMove(game, move, context, play);
    changed = next !== null;
    update = next ?? update;
  }
  return update;
}

/** @param changed Whether something happened since the last prompt. */
async function askForMove(
  facts: GameFacts,
  changed: boolean,
  context: CommandContext,
  play: GamePlay,
): Promise<unknown> {
  if (changed) {
    await printPromptBlock(facts, context, play);
  }
  return play.askMove(facts, timeLeft(facts, context));
}

/**
 * A blank line, then the reminder, if the play has one, and a blank line
 * between it and the prompt; then what is known of a turn still open. Only
 * when something happened since the last prompt: after a refused move the
 * prompt comes again at once.
 */
async function printPromptBlock(
  facts: GameFacts,
  { terminal }: CommandContext,
  play: GamePlay,
): Promise<void> {
  terminal.print("");
  if (play.remind) {
    play.remind(facts);
    terminal.print("");
  }
  await play.showOpen?.(facts);
}

/**
 * Prints the time left once, or, with animation, gives the timer that
 * counts it down on the prompt.
 *
 * @returns Undefined without a countdown.
 */
function timeLeft(
  { timeEndsAt }: GameFacts,
  { terminal, now, animation }: CommandContext,
): Timer | undefined {
  if (timeEndsAt === null) {
    return undefined;
  }
  if (animation.enabled) {
    const label = (seconds: number) => text("play.countdown", { seconds });
    return { endsAt: timeEndsAt, now, label };
  }
  const seconds = secondsLeft(timeEndsAt, now());
  terminal.print(text("play.timeLeft", { seconds }));
  return undefined;
}

/**
 * Sends the move, and prints what is new, or that the time ended before it.
 *
 * @returns Null when the engine refused the move, so nothing changed.
 */
async function answerToMove(
  game: ClientGame,
  move: unknown,
  context: CommandContext,
  play: GamePlay,
): Promise<GameUpdate | null> {
  const now = context.now();
  if (move === TIME_UP) {
    printWarning(context, text("play.timeOver"));
    return shown(lookAtGame(game, now), play);
  }
  const result = sendClientMove(game, move, now);
  printProblem(result, context, play);
  return result.status === MoveStatus.Refused
    ? null
    : shown(result.update, play);
}

/** Says why the engine refused the move, or why it was not sent. */
function printProblem(
  result: MoveResult,
  context: CommandContext,
  { invalidKey }: GamePlay,
): void {
  if (result.status === MoveStatus.Refused) {
    printError(context, text(invalidKey, { reason: result.reason }));
  }
  if (result.status === MoveStatus.TooLate) {
    printWarning(context, text("play.timeUp"));
  }
}

async function shown(update: GameUpdate, play: GamePlay): Promise<GameUpdate> {
  await play.showUpdate(update);
  return update;
}

/**
 * Asks until the line reads as a move, or input ends.
 *
 * @example
 * await askUntilRead(context, "Your guess: ", "Enter numbers.", readItems);
 *
 * @param context Where it asks and prints, and how an error is painted.
 * @param prompt What it asks.
 * @param hint Printed, as an error, when the line does not read as a move.
 * @param timer The countdown, which goes on across the asks.
 * @returns Null when input ended; TIME_UP when
 *   the countdown ran out.
 */
export async function askUntilRead<Move>(
  context: Pick<CommandContext, "terminal" | "animation">,
  prompt: string,
  hint: string,
  read: (line: string) => Move | null,
  timer?: Timer,
): Promise<Move | null | typeof TIME_UP> {
  const { terminal, animation } = context;
  for (;;) {
    const line = await terminal.ask(prompt, timer);
    if (line === null || line === TIME_UP) {
      return line;
    }
    const move = read(line);
    if (move !== null) {
      return move;
    }
    terminal.print(animation.colors.error(hint));
  }
}

type TurnPrinter = {
  readonly showUpdate: (update: GameUpdate) => Promise<void>;
  readonly showOpen: (facts: GameFacts) => Promise<void>;
};

/** The events of one turn, from its first one, as what is printed of it. */
type ReportTurn = (
  events: readonly TurnEvent[],
  facts: GameFacts,
) => TurnReport;

/** What a printer prints with, and what it remembers between two updates. */
type PrinterState = {
  readonly context: CommandContext;
  readonly announce: (facts: GameFacts) => void;
  readonly reportTurn: ReportTurn;
  announced: boolean;
  /** The events of the turn still open. */
  openTurn: readonly TurnEvent[];
  onScreen: OnScreen;
};

/**
 * Prints each turn once it ends, as a paragraph of its own. The first update
 * is announced before any turn. With animation, showOpen reveals a turn still
 * open before the client's prompt; when it ends, only the rest of it is
 * printed.
 *
 * @example
 * const printer = newTurnPrinter(context, announce, reportTurn);
 * await printer.showUpdate(update);
 */
export function newTurnPrinter(
  context: CommandContext,
  announce: (facts: GameFacts) => void,
  reportTurn: ReportTurn,
): TurnPrinter {
  const state: PrinterState = {
    context,
    announce,
    reportTurn,
    announced: false,
    openTurn: [],
    onScreen: NOTHING_ON_SCREEN,
  };
  return {
    showUpdate: (update) => printNewEvents(update, state),
    showOpen: (facts) => revealOpenTurn(facts, state),
  };
}

/** An event that ends its turn prints it; until then, the turn is kept. */
async function printNewEvents(
  { facts, newEvents }: GameUpdate,
  state: PrinterState,
): Promise<void> {
  if (!state.announced) {
    state.announce(facts);
    state.announced = true;
  }
  for (const event of newEvents) {
    state.openTurn = [...state.openTurn, event];
    if (endsTurn(event)) {
      const report = state.reportTurn(state.openTurn, facts);
      await printReport(report, state.context, state.onScreen);
      state.openTurn = [];
      state.onScreen = NOTHING_ON_SCREEN;
    }
  }
}

/**
 * Where turns are listed, the part of a turn still open that is new;
 * remembered, so the finished turn leaves it out.
 */
async function revealOpenTurn(
  facts: GameFacts,
  state: PrinterState,
): Promise<void> {
  const { context, openTurn, onScreen } = state;
  if (context.animation.lists && openTurn.length > 0) {
    const report = state.reportTurn(openTurn, facts);
    state.onScreen = await printOpenTurn(report, context, onScreen);
  }
}

/**
 * The line of a main turn whose time ran out: it has no action and no move.
 *
 * @example
 * outOfTimeLine(1); // "Player 1 ran out of time and lost the turn."
 */
export function outOfTimeLine(position: number): string {
  return text("play.outOfTime", { position });
}

/**
 * The end of a game that somebody won: the Final Answer Set, which every
 * player sees then, and the winner. A winner who never gave a Final Answer
 * is the last player left.
 *
 * @example
 * await reportWinner(end.facts, context); // "Final Answer Set: 2 7 9", "Winner: player 3"
 */
export async function reportWinner(
  facts: Pick<GameFacts, "finalAnswerSet" | "winner">,
  context: Pick<CommandContext, "terminal" | "animation" | "debugLog">,
): Promise<void> {
  const { position, answered } = revealed(facts.winner);
  const items = formatItems(revealed(facts.finalAnswerSet));
  await printParagraph(
    [
      ...(answered ? [] : [text("finalAnswer.lastPlayer", { position })]),
      text("finalAnswer.answerSet", { items }),
      text("finalAnswer.winner", { position }),
    ],
    context,
  );
  context.debugLog("play.end", { winnerPosition: position });
}

/**
 * The items of the game, to remind them before a prompt.
 *
 * @example
 * printGlobalItemSet(facts, terminal); // "Global Item Set: 1 2 3"
 */
export function printGlobalItemSet(
  { globalItemSet }: Pick<GameFacts, "globalItemSet">,
  terminal: Terminal,
): void {
  terminal.print(
    text("play.globalItemSet", { items: formatItems(globalItemSet) }),
  );
}

/**
 * What the core knows only at the end of a game.
 *
 * @example
 * revealed(end.facts.partition).remainingItemSet; // [2, 6]
 *
 * @throws {Error} When it is not known yet: the game is not over.
 */
export function revealed<Shown>(known: Shown | null): Shown {
  if (known === null) {
    throw new Error("it is not known yet: expected the end of a game");
  }
  return known;
}
