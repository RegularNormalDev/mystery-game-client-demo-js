// Three people in one game, as an app with several players starts it.
import {
  FinalAnswerAction,
  GuessAction,
  groupGame,
  isInvalid,
  joinClientGame,
  startClientGame,
} from "mystery-game-client/core";
import type {
  ClientGame,
  GameUpdate,
  Invalid,
  MoveResult,
} from "mystery-game-client/core";

/**
 * With this seed ana holds 9 and 1, eva 7 and 6, and leo 5 and 4, at the
 * positions 1, 2 and 3. Nobody holds 2, 3, 8 and 10.
 */
export const GROUP_SEED = "1".padStart(64, "0");
export const TURN_TIME = 30;
export const RESPONSE_TIME = 10;
export const NOBODY_HOLDS = [2, 3];

export const guess = (...move: number[]): unknown => ({
  kind: GuessAction,
  move,
});
export const answer = (...move: number[]): unknown => ({
  kind: FinalAnswerAction,
  move,
});

export type GroupTable = {
  readonly ana: ClientGame;
  readonly eva: ClientGame;
  readonly leo: ClientGame;
};

/** @param now When the game starts. */
export function groupTable(now = 0, isTimed = true): GroupTable {
  const settings = groupGame(
    ["ana", "eva", "leo"],
    { globalSize: 10, finalAnswerSetSize: 2, playerCount: 3, playerSetSize: 2 },
    {
      positions: [1, 2, 3],
      turnTime: isTimed ? TURN_TIME : null,
      responseTime: isTimed ? RESPONSE_TIME : null,
    },
  );
  const ana = valid(startClientGame(settings, "ana", now, GROUP_SEED));
  return {
    ana,
    eva: valid(joinClientGame(ana, "eva", now)),
    leo: valid(joinClientGame(ana, "leo", now)),
  };
}

/** @throws {Error} When the engine refused it. */
export function valid<Value extends object>(value: Value | Invalid): Value {
  if (isInvalid(value)) {
    throw new Error(`expected it to be valid, got: ${JSON.stringify(value)}`);
  }
  return value;
}

/** @throws {Error} When the move was refused. */
export function updateOf(result: MoveResult): GameUpdate {
  if (result.status === "Refused") {
    throw new Error(`expected an update, got: ${result.reason}`);
  }
  return result.update;
}
