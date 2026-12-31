// An interactive guessing response: a bot guesses at random as player 1, and
// the client responds, by default as player 2, the first to respond. It is the
// engine's tutorial of the guessing response: one main turn, and every set is
// shown at the end. The engine judges every response and says what the client
// may see. It looks like the match: a welcome, the seat, the reminder before
// the prompt and the turn as a list.
import {
  FIRST_RESPONDER_POSITION,
  GUESSER_POSITION,
  guessingResponseGame,
} from "../core/client-core.ts";
import { CLIENT_ID, sizesOf } from "../shared/game/client-games.ts";
import { reportGuessGameEnd } from "../shared/game/guess-game.ts";
import { playGuided, refuseSeat } from "../shared/game/guided-play.ts";
import type { GuidedGame } from "../shared/game/guided-play.ts";
import { welcomeMystery, welcomePlayers } from "../shared/game/introduction.ts";
import { readResponse } from "../shared/game/read-items.ts";
import { askUntilRead } from "../shared/game/session-game.ts";
import { text } from "../shared/view/texts.ts";
import type { GameSetSizes } from "../core/client-core.ts";
import type { CommandContext } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";

/**
 * @example
 * await playGuessingResponse({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1 }, context);
 */
export async function playGuessingResponse(
  options: CommandOptions,
  context: CommandContext,
): Promise<boolean> {
  const position = options.position ?? FIRST_RESPONDER_POSITION;
  if (position === GUESSER_POSITION) {
    return refuseSeat(context, "howToPlay.seatRefused.guessingResponse");
  }
  return playGuided(responseOf(options, position, context), context);
}

function responseOf(
  options: CommandOptions,
  position: number,
  context: CommandContext,
): GuidedGame {
  return {
    settings: guessingResponseGame(CLIENT_ID, sizesOf(options), position),
    welcome: welcomeLines,
    guidance: {
      askMove: () => askForResponse(context),
      invalidKey: "guessingResponse.invalid",
    },
    stoppedKey: "guessingResponse.noResponse",
    finish: reportGuessGameEnd,
  };
}

/** The mystery, who holds what, and how to respond. */
function welcomeLines(sizes: GameSetSizes): readonly string[] {
  return [
    welcomeMystery(sizes),
    ...welcomePlayers(sizes),
    ...text("guessingResponse.welcome").split("\n"),
  ];
}

/** @returns Null when input ended. */
function askForResponse(context: CommandContext): Promise<unknown> {
  return askUntilRead(
    context,
    text("guessingResponse.prompt"),
    text("guessingResponse.notAnItem"),
    readResponse,
  );
}
