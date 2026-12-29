// An interactive guessing response: a bot guesses at random as player 1, and
// the client is player 2, the first to respond. It is the engine's tutorial
// of the guessing response: one main turn, and every set is shown at the
// end. The engine judges every response and says what the client may see.
import { guessingResponseGame } from "../core/client-core.ts";
import { CLIENT_ID, sizesOf } from "../shared/game/client-games.ts";
import { formatItems } from "../shared/view/formatting.ts";
import {
  announceOwnSet,
  reportGuessGameEnd,
  reportResponses,
} from "../shared/game/guess-game.ts";
import { readResponse } from "../shared/game/read-items.ts";
import {
  askUntilRead,
  newTurnPrinter,
  playGame,
  revealed,
  startGame,
} from "../shared/game/session-game.ts";
import type { GamePlay } from "../shared/game/session-game.ts";
import { text } from "../shared/view/texts.ts";
import type { CommandContext, Terminal } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";
import type { GameFacts } from "../core/client-core.ts";

/**
 * @example
 * await playGuessingResponse({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 */
export async function playGuessingResponse(
  options: CommandOptions,
  context: CommandContext,
): Promise<void> {
  const { terminal } = context;
  const settings = guessingResponseGame(CLIENT_ID, sizesOf(options));
  const game = startGame(settings, context);
  if (game === null) {
    return;
  }
  const end = await playGame(game, context, gamePlay(context));
  if (end === null) {
    terminal.print(text("guessingResponse.noResponse"));
    return;
  }
  await reportGuessGameEnd(end, context);
}

function gamePlay(context: CommandContext): GamePlay {
  const { terminal } = context;
  return {
    askMove: () => askForResponse(terminal),
    showUpdate: newTurnPrinter(
      context,
      (facts) => announceGuess(facts, terminal),
      reportResponses,
    ).showUpdate,
    invalidKey: "guessingResponse.invalid",
  };
}

/** The client's own set, and the guess of the bot they respond to. */
function announceGuess(facts: GameFacts, terminal: Terminal): void {
  announceOwnSet(facts, terminal);
  const { items } = revealed(facts.guessToRespondTo);
  terminal.print(text("result.guess", { items: formatItems(items) }));
}

/** @returns Null when input ended. */
function askForResponse(terminal: Terminal): Promise<unknown> {
  return askUntilRead(
    terminal,
    "guessingResponse.prompt",
    "guessingResponse.notAnItem",
    readResponse,
  );
}
