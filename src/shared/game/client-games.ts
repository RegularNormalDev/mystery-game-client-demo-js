// The games of the core, as the options of a command or a menu screen set
// them. The client is the only player of its own; the engine's bots play the
// other positions.
import { finalAnswerGame, matchGame } from "../../core/client-core.ts";
import {
  isInvalid,
  validateGameSettings,
  validateSeed,
} from "mystery-game-engine";
import { isForScale } from "../command-line/arguments.ts";
import { seedOf } from "./seed.ts";
import type { GameSizes, PlayBlocks } from "../../core/client-core.ts";
import type {
  CommandOptions,
  ScaleOptions,
  SizeOptions,
} from "../command-line/arguments.ts";
import type { GameSettings, SizesToTry } from "mystery-game-engine";
import type { TimeAllowance } from "../view/animation.ts";

/**
 * Why the engine refuses a game, asked before it is played, so a screen can
 * say it while the settings are still being chosen.
 *
 * @example
 * refusalOf(matchGameOf({ ...defaultOptions(), players: 1 }), "7"); // "at least 2 players are needed"
 *
 * @param seed As typed. Undefined when the client draws one, which is always
 *   valid.
 * @returns The engine's reason, or null when it accepts the game and the seed.
 */
export function refusalOf(
  settings: GameSettings,
  seed: string | undefined,
): string | null {
  const checks = [validateGameSettings(settings), validateSeed(seedOf(seed))];
  const refused = checks.find(isInvalid);
  return refused === undefined ? null : refused.reason;
}

/** The one player ID of the client. */
export const CLIENT_ID = "client";

/**
 * A scenario or a scale run always sits the client at position 1, with no
 * time limit, so its reports read the same for a seed.
 */
export const SCENARIO_BLOCKS: PlayBlocks = Object.freeze({
  position: 1,
  turnTime: null,
  responseTime: null,
});

/**
 * The blocks typed in the options of a command or a menu screen. With
 * animation, each time limit also gets the seconds the animation may take,
 * so it never eats the client's time; no limit stays none.
 *
 * @example
 * playBlocksOf({ position: 2, "turn-time": 30 }); // { position: 2, turnTime: 30, responseTime: 30 }
 *
 * @param allowance None by default.
 */
export function playBlocksOf(
  options: Partial<CommandOptions>,
  allowance: TimeAllowance = { turn: 0, response: 0 },
): PlayBlocks {
  const turnTime = options["turn-time"] ?? null;
  const responseTime = options["response-time"] ?? turnTime;
  return {
    position: options.position ?? null,
    turnTime: plusAllowance(turnTime, allowance.turn),
    responseTime: plusAllowance(responseTime, allowance.response),
  };
}

/**
 * Only a limit the engine accepts gets the allowance: 0 or less stays as it
 * is, so the engine still refuses it (settings are never silently fixed).
 *
 * @param seconds Null for no limit.
 */
function plusAllowance(
  seconds: number | null,
  allowance: number,
): number | null {
  return seconds === null || seconds <= 0 ? seconds : seconds + allowance;
}

/**
 * The sizes typed in the options of a command or a menu screen.
 *
 * @example
 * sizesOf({ global: 10, "final-answer-set": 3, players: 4, "player-set": 1 });
 */
export function sizesOf(options: CommandOptions): GameSizes {
  return {
    globalSize: options.global,
    finalAnswerSetSize: options["final-answer-set"],
    playerCount: options.players,
    playerSetSize: options["player-set"],
  };
}

/**
 * The complete game, as the options of a command or a menu screen set it.
 *
 * @example
 * matchGameOf({ ...defaultOptions(), position: 2 }).chosenPositions; // [2]
 *
 * @param allowance Added to the time limits.
 * @returns The settings.
 */
export function matchGameOf(
  options: CommandOptions,
  allowance?: TimeAllowance,
): GameSettings {
  const blocks = playBlocksOf(options, allowance);
  return matchGame(CLIENT_ID, sizesOf(options), blocks);
}

/**
 * The game of only Final Answers, as the options set it.
 *
 * @example
 * finalAnswerGameOf(defaultOptions()).chosenPositions; // null: a random seat
 *
 * @param allowance Added to the time limits.
 * @returns The settings.
 */
export function finalAnswerGameOf(
  options: CommandOptions,
  allowance?: TimeAllowance,
): GameSettings {
  const blocks = playBlocksOf(options, allowance);
  return finalAnswerGame(CLIENT_ID, sizesOf(options), blocks);
}

/**
 * The same game with lists of sizes, as runScale takes them.
 *
 * @example
 * sizesToTryOf({ global: [5, 10], "final-answer-set": [2], players: [3], "player-set": [1] });
 */
export function sizesToTryOf(
  options: ScaleOptions | CommandOptions,
): SizesToTry {
  const sizes = isForScale(options) ? options : listsOf(options);
  return {
    globalSizes: sizes.global,
    finalAnswerSetSizes: sizes["final-answer-set"],
    playerCounts: sizes.players,
    playerSetSizes: sizes["player-set"],
  };
}

/** One game is a scale run with one size of each. */
function listsOf(options: CommandOptions): SizeOptions<readonly number[]> {
  return {
    global: [options.global],
    "final-answer-set": [options["final-answer-set"]],
    players: [options.players],
    "player-set": [options["player-set"]],
  };
}
