// An interactive guess: the client is player 1 and guesses, and the bots
// respond at once. It is the engine's tutorial of the guess: one main turn,
// and every set is shown at the end. The engine checks the guess, judges every
// response and says what the client may see. It looks like the match: a
// welcome, the seat, the reminder before the prompt and the turn as a list.
import {
  GUESSER_POSITION,
  GuessAction,
  guessGame,
} from "../core/client-core.ts";
import type { GameSetSizes } from "../core/client-core.ts";

import { CLIENT_ID, sizesOf } from "../shared/game/client-games.ts";
import { reportGuessGameEnd } from "../shared/game/guess-game.ts";
import { playGuided, refuseSeat } from "../shared/game/guided-play.ts";
import type { GuidedGame } from "../shared/game/guided-play.ts";
import {
  exampleItems,
  welcomeMystery,
  welcomePlayers,
} from "../shared/game/introduction.ts";
import { actionReader } from "../shared/game/read-items.ts";
import { askUntilRead } from "../shared/game/session-game.ts";
import { text } from "../shared/view/texts.ts";
import type { CommandContext } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";

/**
 * @example
 * await playGuess({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 */
export async function playGuess(
  options: CommandOptions,
  context: CommandContext,
): Promise<boolean> {
  if ((options.position ?? GUESSER_POSITION) !== GUESSER_POSITION) {
    return refuseSeat(context, "howToPlay.seatRefused.guess");
  }
  return playGuided(guessOf(options, context), context);
}

function guessOf(options: CommandOptions, context: CommandContext): GuidedGame {
  return {
    settings: guessGame(CLIENT_ID, sizesOf(options)),
    welcome: welcomeLines,
    guidance: {
      askMove: () => askForGuess(context),
      invalidKey: "guess.invalid",
    },
    stoppedKey: "guess.noGuess",
    finish: reportGuessGameEnd,
  };
}

/** The mystery, who holds what, and how to guess. */
function welcomeLines(sizes: GameSetSizes): readonly string[] {
  const example = exampleItems(sizes.finalAnswerSetSize);
  const size = sizes.finalAnswerSetSize;
  return [
    welcomeMystery(sizes),
    ...welcomePlayers(sizes),
    ...text("guess.welcome", { size, example }).split("\n"),
  ];
}

function askForGuess(context: CommandContext): Promise<unknown> {
  return askUntilRead(
    context,
    text("guess.prompt"),
    text("guess.notAGuess"),
    actionReader(GuessAction),
  );
}
