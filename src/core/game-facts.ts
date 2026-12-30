// What an app can show of a game at one moment, for its one person: only what
// that player may know, ready to draw. The engine hides the rest.
import { FinalAnswerAction, Hidden, PlayerStatus } from "mystery-game-engine";
import type {
  Item,
  Partition,
  Player,
  PlayerView,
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
  /** The guess to respond to; null when the person must pick a main action. */
  readonly guessToRespondTo: Omit<GuessedEvent, "type"> | null;
  /** The responses the engine allows, each ready to send; null on a main turn. */
  readonly allowedMoves: readonly unknown[] | null;
  /** On the clock of the `now` the app passes; null without a time limit. */
  readonly timeEndsAt: number | null;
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
  { player, timeEndsAt, isGameOver, partition }: SessionView,
  guess: GuessedEvent | null,
): GameFacts {
  return {
    position: player.position,
    players: player.players,
    globalItemSet: player.globalItemSet,
    playerSet: player.playerSet,
    finalAnswerSetSize: player.finalAnswerSetSize,
    shownToYou: itemsShownTo(player),
    guessToRespondTo: guess && { position: guess.position, items: guess.items },
    allowedMoves: player.allowedMoves,
    timeEndsAt,
    isGameOver,
    winner: winnerOf(player),
    finalAnswerSet: unlessHidden(player.finalAnswerSet),
    partition: unlessHidden(partition),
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
