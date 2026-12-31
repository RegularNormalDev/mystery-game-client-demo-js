// The games an app can start, as blocks of the engine's settings (D98): each
// one is the complete game with some blocks changed. One person plays, or
// several in a group game, with the player IDs the app gives; the engine's
// bots play the other positions.
import {
  FinalAnswerAction,
  GuessAction,
  completeGame,
  createTimeLimits,
} from "mystery-game-engine";
import type { GameSettings, PlayerId } from "mystery-game-engine";

export type GameSizes = {
  readonly globalSize: number;
  readonly finalAnswerSetSize: number;
  /** The people and the bots together. */
  readonly playerCount: number;
  readonly playerSetSize: number;
};

/**
 * The blocks of a whole game that a person chooses besides the sizes. Null
 * leaves a block open: the engine draws the seat, and there is no time limit.
 */
export type PlayBlocks = {
  /** The person's position, or null for a random one. */
  readonly position: number | null;
  /** Seconds for a main turn, or null. */
  readonly turnTime: number | null;
  /** Seconds for a response, or null for the turn time. */
  readonly responseTime: number | null;
};

/**
 * The complete game against bots.
 *
 * @example
 * matchGame("ana", { globalSize: 10, finalAnswerSetSize: 2, playerCount: 3, playerSetSize: 2 },
 *   { position: null, turnTime: 60, responseTime: 30 });
 *
 * @param sizes Null when a scale run sets them.
 */
export function matchGame(
  playerId: string,
  sizes: GameSizes | null,
  blocks: PlayBlocks,
): GameSettings {
  return withBlocks(sizedGame(playerId, sizes), blocks);
}

/**
 * Only Final Answers, until somebody wins.
 *
 * @example
 * finalAnswerGame("ana", sizes, blocks).mainActions; // [FinalAnswerAction]
 *
 * @param sizes Null when a scale run sets them.
 */
export function finalAnswerGame(
  playerId: string,
  sizes: GameSizes | null,
  blocks: PlayBlocks,
): GameSettings {
  const mainActions = [FinalAnswerAction];
  return withBlocks({ ...sizedGame(playerId, sizes), mainActions }, blocks);
}

/** The blocks a group chooses besides the sizes. */
export type GroupBlocks = Pick<PlayBlocks, "turnTime" | "responseTime"> & {
  /** One for each person, in the order of their IDs, or null for random ones. */
  readonly positions: readonly number[] | null;
};

/**
 * The complete game for several people. Bots play the positions that are left.
 *
 * @example
 * groupGame(["ana", "eva"], { globalSize: 10, finalAnswerSetSize: 2, playerCount: 3, playerSetSize: 2 },
 *   { positions: null, turnTime: 60, responseTime: 30 }).botCount; // 1
 */
export function groupGame(
  playerIds: readonly PlayerId[],
  sizes: GameSizes,
  { positions, turnTime, responseTime }: GroupBlocks,
): GameSettings {
  return {
    ...withSizes(completeGame(playerIds), sizes),
    chosenPositions: positions,
    timeLimits: createTimeLimits(turnTime, responseTime ?? turnTime),
  };
}

/** The position that guesses first, and the only one of the guess tutorial. */
export const GUESSER_POSITION = 1;

/** The first to respond to the guess of position 1: the default seat. */
export const FIRST_RESPONDER_POSITION = 2;

/**
 * A tutorial of the guess: the person guesses at position 1.
 *
 * @example
 * guessGame("ana", sizes).mainTurnLimit; // 1
 *
 * @param sizes Null when a scale run sets them.
 */
export function guessGame(
  playerId: string,
  sizes: GameSizes | null,
): GameSettings {
  return guessTutorial(playerId, sizes, GUESSER_POSITION);
}

/**
 * A tutorial of the guessing response: a bot guesses at position 1, and the
 * person responds, by default as the first, at 2.
 *
 * @example
 * guessingResponseGame("ana", sizes).chosenPositions; // [2]
 * guessingResponseGame("ana", sizes, 3).chosenPositions; // [3]
 *
 * @param sizes Null when a scale run sets them.
 * @param position The person's, 2 or more: position 1 is the guess. The
 *   engine refuses one that does not fit.
 */
export function guessingResponseGame(
  playerId: string,
  sizes: GameSizes | null,
  position: number = FIRST_RESPONDER_POSITION,
): GameSettings {
  return guessTutorial(playerId, sizes, position);
}

/**
 * The blocks of a game for these sizes: the other players are bots. A scale
 * run sets the sizes of each of its games, so it passes none.
 */
function sizedGame(playerId: string, sizes: GameSizes | null): GameSettings {
  const game = completeGame([playerId]);
  return sizes === null ? game : withSizes(game, sizes);
}

function withSizes(game: GameSettings, sizes: GameSizes): GameSettings {
  return {
    ...game,
    botCount: sizes.playerCount - game.playerIds.length,
    globalSize: sizes.globalSize,
    finalAnswerSetSize: sizes.finalAnswerSetSize,
    playerSetSize: sizes.playerSetSize,
  };
}

function withBlocks(
  game: GameSettings,
  { position, turnTime, responseTime }: PlayBlocks,
): GameSettings {
  return {
    ...game,
    chosenPositions: position === null ? null : [position],
    timeLimits: createTimeLimits(turnTime, responseTime ?? turnTime),
  };
}

/**
 * One main turn, and every set is shown at the end.
 *
 * @param position The person's.
 */
function guessTutorial(
  playerId: string,
  sizes: GameSizes | null,
  position: number,
): GameSettings {
  return {
    ...sizedGame(playerId, sizes),
    mainActions: [GuessAction],
    chosenPositions: [position],
    mainTurnLimit: 1,
    showSetsAtEnd: true,
  };
}
