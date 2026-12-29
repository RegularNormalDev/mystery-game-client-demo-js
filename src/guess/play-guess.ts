// An interactive guess: the client is player 1 and guesses, and the bots
// respond at once. It is the engine's tutorial of the guess: one main turn,
// and every set is shown at the end. The engine checks the guess, judges every
// response and says what the client may see.
import { GuessAction, guessGame } from "../core/client-core.ts";
import { CLIENT_ID, sizesOf } from "../shared/game/client-games.ts";
import {
  announceOwnSet,
  reportGuessGameEnd,
  reportResponses,
} from "../shared/game/guess-game.ts";
import { mainMoveReader } from "../shared/game/read-items.ts";
import {
  askUntilRead,
  newTurnPrinter,
  playGame,
  startGame,
} from "../shared/game/session-game.ts";
import type { GamePlay } from "../shared/game/session-game.ts";
import { text } from "../shared/view/texts.ts";
import type { CommandContext, Terminal } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";

/**
 * @example
 * await playGuess({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 */
export async function playGuess(
  options: CommandOptions,
  context: CommandContext,
): Promise<void> {
  const { terminal } = context;
  const game = startGame(guessGame(CLIENT_ID, sizesOf(options)), context);
  if (game === null) {
    return;
  }
  const end = await playGame(game, context, gamePlay(context));
  if (end === null) {
    terminal.print(text("guess.noGuess"));
    return;
  }
  await reportGuessGameEnd(end, context);
}

function gamePlay(context: CommandContext): GamePlay {
  const { terminal } = context;
  return {
    askMove: () => askForGuess(terminal),
    showUpdate: newTurnPrinter(
      context,
      (facts) => announceOwnSet(facts, terminal),
      reportResponses,
    ).showUpdate,
    invalidKey: "guess.invalid",
  };
}

function askForGuess(terminal: Terminal): Promise<unknown> {
  return askUntilRead(
    terminal,
    "guess.prompt",
    "play.notNumbers",
    mainMoveReader(GuessAction),
  );
}
