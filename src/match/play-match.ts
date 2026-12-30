// An interactive match: the client sits where --position says, or where the
// engine draws, and picks a guess or a Final Answer on each turn, and responds to the guesses of the bots. The engine's
// game session plays it, bots included; this file only asks and reports.
import type { GameFacts } from "../core/client-core.ts";
import type { SetSizes } from "mystery-game-engine";
import { matchGameOf } from "../shared/game/client-games.ts";
import { playGuided } from "../shared/game/guided-play.ts";
import { welcomeMystery, welcomePlayers } from "../shared/game/introduction.ts";
import { askUntilRead, reportWinner } from "../shared/game/session-game.ts";
import { text } from "../shared/view/texts.ts";
import { MOVE_INPUTS } from "./moves.ts";
import type { CommandContext } from "../program/commands.ts";
import type { CommandOptions } from "../shared/command-line/arguments.ts";
import type { Timer } from "../shared/terminal/key-terminal.ts";

/**
 * @example
 * await playMatch({ global: 10, players: 4, "final-answer-set": 3,
 *   "player-set": 1, seed: 7 }, context);
 */
export async function playMatch(
  options: CommandOptions,
  context: CommandContext,
): Promise<boolean> {
  const { animation } = context;
  return playGuided(
    {
      settings: matchGameOf(options, animation.allowance(options.players)),
      welcome: welcomeLines,
      guidance: {
        askMove: (facts, timer) => askForMove(facts, context, timer),
        invalidKey: "match.invalid",
      },
      stoppedKey: "match.noMove",
      finish: ({ facts }, finishContext) => reportWinner(facts, finishContext),
    },
    context,
  );
}

/** The match: its mystery, then the risk of a wrong Final Answer. */
function welcomeLines(sizes: SetSizes): readonly string[] {
  return [
    welcomeMystery(sizes),
    ...welcomePlayers(sizes),
    ...text("match.welcomeRisk").split("\n"),
  ];
}

/**
 * A main action on the client's own turn; a response when a bot guessed.
 *
 * @returns Null when input ended.
 */
function askForMove(
  { guessToRespondTo }: GameFacts,
  context: CommandContext,
  timer?: Timer,
): Promise<unknown> {
  const input = MOVE_INPUTS[guessToRespondTo === null ? "action" : "response"];
  return askUntilRead(
    context,
    text(input.prompt),
    text(input.hint),
    input.read,
    timer,
  );
}
