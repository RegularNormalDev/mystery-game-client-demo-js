// How many items each set of a game has, before it starts: an app can say it
// in its welcome, when no item is known yet. The engine gives the sizes and
// says whether they fit; only the size of the Remaining Item Set is worked
// out here.
import {
  isInvalid,
  setSizesOf,
  validateGameSettings,
} from "mystery-game-engine";
import type { GameSettings, Invalid, SetSizes } from "mystery-game-engine";

/** The sizes of the engine, and what they leave over. */
export type GameSetSizes = SetSizes & {
  /** 0 when every item is in another set. */
  readonly remainingItemSetSize: number;
};

/**
 * The Remaining Item Set has what the Final Answer Set and the Player Sets
 * leave of the Global Item Set (D21).
 *
 * @example
 * gameSetSizesOf(matchGame("ana", sizes, blocks)); // { globalSize: 10, ..., remainingItemSetSize: 3 }
 *
 * @returns Invalid with the engine's reason when it refuses the settings: the
 *   sets may not fit, so there is no size to give.
 */
export function gameSetSizesOf(settings: GameSettings): GameSetSizes | Invalid {
  const check = validateGameSettings(settings);
  if (isInvalid(check)) {
    return check;
  }
  const sizes = setSizesOf(settings);
  const { globalSize, finalAnswerSetSize, playerCount, playerSetSize } = sizes;
  const remainingItemSetSize =
    globalSize - finalAnswerSetSize - playerCount * playerSetSize;
  return { ...sizes, remainingItemSetSize };
}
