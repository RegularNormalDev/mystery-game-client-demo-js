// What an app can show of a game at one moment, for its one person: only what
// that player may know, ready to draw. The engine hides the rest.
import { FinalAnswerAction, Hidden, PlayerStatus } from "mystery-game-engine";
import type {
  Item,
  Partition,
  Player,
  PlayerView,
  SeatView,
  SessionView,
} from "mystery-game-engine";

import { itemsShownTo } from "./turn-events.ts";
import type { GuessedEvent, ShownItem } from "./turn-events.ts";

/** Who won, and how. */
export type GameWinner = {
  readonly position: number;
  /** False for the last player left, who wins without a Final Answer. */
  readonly answered: boolean;
};

export type GameFacts = {
  /** The person's seat. */
  readonly position: number;
  /** In position order, with the status of each. */
  readonly players: readonly Player[];
  readonly globalItemSet: readonly Item[];
  readonly playerSet: readonly Item[];
  readonly finalAnswerSetSize: number;
  /** The items shown to the person's own guesses, each once. */
  readonly shownToYou: readonly ShownItem[];
  /**
   * Who must act now, or when a paused game goes on: with the person's
   * position, it is their turn. Empty when the game is over.
   */
  readonly positionsToAct: readonly number[];
  /**
   * Names the turn this person must act in, or null when they do not have to.
   * A move is for the turn they saw.
   */
  readonly turnToAct: number | null;
  /** In position order: who is there, who is away, and which ones are bots. */
  readonly seatStates: readonly SeatView[];
  /** The guess this person must respond to, or null. */
  readonly guessToRespondTo: Omit<GuessedEvent, "type"> | null;
  /** The responses the engine allows to it, each ready to send, or null. */
  readonly allowedMoves: readonly unknown[] | null;
  /**
   * On the clock of the `now` the app passes; null without a time limit, or
   * while the game is paused.
   */
  readonly timeEndsAt: number | null;
  /** Nobody can act until it is resumed. */
  readonly isPaused: boolean;
  /** Seconds, only while a game with a time limit is paused; else null. */
  readonly remainingTime: number | null;
  readonly isGameOver: boolean;
  /** Null while nobody has won. */
  readonly winner: GameWinner | null;
  /** Null until there is a winner. */
  readonly finalAnswerSet: readonly Item[] | null;
  /** Every set, at the end of a tutorial; null in the other games. */
  readonly partition: Partition | null;
};

/**
 * @example
 * factsOf(view).shownToYou; // [{ item: 4, position: 3 }]
 *
 * @param guess The guess that is still open, or null.
 */
export function factsOf(
  view: SessionView,
  guess: GuessedEvent | null,
): GameFacts {
  const { player } = view;
  return {
    position: player.position,
    players: player.players,
    globalItemSet: player.globalItemSet,
    playerSet: player.playerSet,
    finalAnswerSetSize: player.finalAnswerSetSize,
    shownToYou: itemsShownTo(player),
    guessToRespondTo: guess && { position: guess.position, items: guess.items },
    allowedMoves: player.allowedMoves,
    turnToAct: turnToActIn(view),
    ...stateOf(view),
    winner: winnerOf(player),
    ...setsShownAtEnd(view),
  };
}

function setsShownAtEnd({
  player,
  partition,
}: SessionView): Pick<GameFacts, "finalAnswerSet" | "partition"> {
  return {
    finalAnswerSet: unlessHidden(player.finalAnswerSet),
    partition: unlessHidden(partition),
  };
}

/**
 * How many main turns ended before the one this player must act in: they act
 * at most once in each, so the number names their turn.
 *
 * @example
 * turnToActIn(view); // 4
 *
 * @returns Null when they do not have to act.
 */
export function turnToActIn({
  player,
  positionsToAct,
}: SessionView): number | null {
  return positionsToAct.includes(player.position)
    ? player.playedTurns.length
    : null;
}

type GameState = Pick<
  GameFacts,
  | "positionsToAct"
  | "seatStates"
  | "timeEndsAt"
  | "isPaused"
  | "remainingTime"
  | "isGameOver"
>;

/** What is the same for everyone in the game. */
function stateOf(view: SessionView): GameState {
  return {
    positionsToAct: view.positionsToAct,
    seatStates: view.seatStates,
    timeEndsAt: view.timeEndsAt,
    isPaused: view.isPaused,
    remainingTime: view.remainingTime,
    isGameOver: view.isGameOver,
  };
}

/**
 * A winner who never gave a Final Answer is the last player left.
 *
 * @example
 * winnerOf(view.player); // { position: 3, answered: true }
 *
 * @returns Null while nobody has won.
 */
export function winnerOf({
  players,
  playedTurns,
}: Pick<PlayerView, "players" | "playedTurns">): GameWinner | null {
  const winner = players.find(({ status }) => status === PlayerStatus.Winner);
  if (winner === undefined) {
    return null;
  }
  const { position } = winner;
  const answered = playedTurns.some(
    ({ action }) =>
      action?.kind === FinalAnswerAction && action.actorPosition === position,
  );
  return { position, answered };
}

/**
 * The time left as an app shows it: whole seconds, rounded up, never below 0.
 *
 * @example
 * secondsLeft(100, 57.5); // 43
 */
export function secondsLeft(timeEndsAt: number, now: number): number {
  return Math.max(0, Math.ceil(timeEndsAt - now));
}

function unlessHidden<Shown>(shown: Shown | typeof Hidden): Shown | null {
  return shown === Hidden ? null : shown;
}
