// What the people of a game choose when one of them goes away, and how their
// votes are counted. It is not a rule of the game: the engine only gets the
// result (see game-table).

export const AwayChoice = Object.freeze({
  /** The game stays paused until the player is back. */
  Wait: "Wait",
  /** The game goes on, and the turns of the player pass. */
  PassTurns: "PassTurns",
  /** A bot plays for the player until they are back. */
  Bot: "Bot",
} as const);

export type AwayChoiceName = (typeof AwayChoice)[keyof typeof AwayChoice];

/** What happens with no votes, or when no choice has more than the others. */
export const DEFAULT_AWAY_CHOICE = AwayChoice.PassTurns;

/**
 * The choice with the most votes. Whoever did not vote does not count.
 *
 * @example
 * mostVoted(["Bot", "Wait", "Bot"]); // "Bot"
 * mostVoted(["Bot", "Wait"]); // "PassTurns"
 *
 * @param votes One for each person who voted.
 */
export function mostVoted(votes: readonly AwayChoiceName[]): AwayChoiceName {
  const counted = Object.values(AwayChoice).map((choice) => ({
    choice,
    count: votes.filter((vote) => vote === choice).length,
  }));
  const most = Math.max(...counted.map(({ count }) => count));
  const [first, ...tied] = counted.filter(({ count }) => count === most);
  return first === undefined || tied.length > 0
    ? DEFAULT_AWAY_CHOICE
    : first.choice;
}
