// Whole games played with the core as an app plays them, for the test that
// compares Node with a browser. The same file runs in both, so it imports
// only what an app can, and picks its moves from its own numbers.
import {
  FinalAnswerAction,
  GuessAction,
  finalAnswerGame,
  guessGame,
  guessingResponseGame,
  isInvalid,
  lookAtGame,
  matchGame,
  sendClientMove,
  startClientGame,
} from "mystery-game-client/core";
import type {
  ClientGame,
  GameFacts,
  GameSettings,
  GameUpdate,
  MoveResult,
} from "mystery-game-client/core";

export { text } from "mystery-game-client/texts";

/** Everything the core answered in one game, from the first look to the end. */
export type PlayedGame = {
  readonly seed: number;
  readonly first: GameUpdate;
  readonly results: readonly MoveResult[];
  readonly last: GameUpdate;
};

const PLAYER_ID = "ana";
const TURN_SECONDS = 10;
const MOVE_LIMIT = 500;
const BLOCKS = {
  position: null,
  turnTime: TURN_SECONDS,
  responseTime: TURN_SECONDS,
};
const SIZES = [
  { globalSize: 10, finalAnswerSetSize: 3, playerCount: 4, playerSetSize: 1 },
  { globalSize: 6, finalAnswerSetSize: 2, playerCount: 2, playerSetSize: 2 },
  { globalSize: 21, finalAnswerSetSize: 3, playerCount: 6, playerSetSize: 3 },
];

/** Gives a whole number from 0, below the one it receives. */
type Numbers = (below: number) => number;

/**
 * Every kind of game, with every size, once for each seed from 1.
 *
 * @example
 * playGames(20).length; // 240
 */
export function playGames(seeds: number): readonly PlayedGame[] {
  return Array.from({ length: seeds }, (_, index) => index + 1).flatMap(
    (seed) =>
      SIZES.flatMap((sizes) =>
        [
          matchGame(PLAYER_ID, sizes, BLOCKS),
          finalAnswerGame(PLAYER_ID, sizes, BLOCKS),
          guessGame(PLAYER_ID, sizes),
          guessingResponseGame(PLAYER_ID, sizes),
        ].map((settings) => playToTheEnd(settings, seed)),
      ),
  );
}

function playToTheEnd(settings: GameSettings, seed: number): PlayedGame {
  const game = startClientGame(settings, PLAYER_ID, 0, fullSeed(seed));
  if (isInvalid(game)) {
    throw new Error(`expected a game, got: ${game.reason}`);
  }
  const numbers = numbersFrom(seed);
  const first = lookAtGame(game, 0);
  const results: MoveResult[] = [];
  let now = 0;
  let { facts } = first;
  while (!facts.isGameOver) {
    if (results.length === MOVE_LIMIT) {
      throw new Error(`the game of seed ${seed} does not end`);
    }
    // Now and then longer than the turn, so some moves come too late.
    now += numbers(TURN_SECONDS + 2);
    const result = playOneMove(game, facts, now, numbers);
    results.push(result);
    facts = result.status === "Refused" ? facts : result.update.facts;
  }
  return { seed, first, results, last: lookAtGame(game, now) };
}

function playOneMove(
  game: ClientGame,
  facts: GameFacts,
  now: number,
  numbers: Numbers,
): MoveResult {
  return sendClientMove(game, pickMove(facts, numbers), now);
}

/** Mostly a move the engine allows; one in eight is not. */
function pickMove(facts: GameFacts, numbers: Numbers): unknown {
  if (numbers(8) === 0) {
    return { kind: GuessAction, move: [1, 1] };
  }
  if (facts.allowedMoves !== null) {
    return facts.allowedMoves[numbers(facts.allowedMoves.length)];
  }
  const kind = numbers(4) === 0 ? FinalAnswerAction : GuessAction;
  return { kind, move: pickItems(facts, numbers) };
}

function pickItems(
  { globalItemSet, finalAnswerSetSize }: GameFacts,
  numbers: Numbers,
): readonly number[] {
  const left = [...globalItemSet];
  return Array.from({ length: finalAnswerSetSize }, () =>
    left.splice(numbers(left.length), 1),
  ).flat();
}

/** As an app writes a short seed for the engine: 64 characters. */
function fullSeed(seed: number): string {
  return String(seed).padStart(64, "0");
}

/** The same numbers for the same seed, in Node and in a browser. */
function numbersFrom(seed: number): Numbers {
  let state = seed * 7919;
  return (below) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
}
