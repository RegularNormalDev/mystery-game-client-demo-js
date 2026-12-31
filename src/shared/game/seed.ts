// The engine takes one seed when a game starts, and every random choice of the
// game follows from it. A person types a short one, such as 7, to repeat a
// game; this file writes it as the engine wants it, or draws one.
import { randomBytes, randomInt } from "node:crypto";

/** A seed has 256 bits, written as this many characters (prototype D124). */
const SEED_LENGTH = 64;
const SEED_BYTES = 32;
/** The menu draws a short one, so its Repeat line stays easy to type. */
const LARGEST_SHORT_SEED = 999999;

/**
 * The seed of a game: the one typed with --seed, so the game repeats, or a
 * random one that nobody can guess (D125). A short seed, any whole number, gets
 * zeros before it, as the test cases of the prototype write theirs. The engine
 * checks the rest, and refuses one that is not a seed.
 *
 * @example
 * seedOf("7"); // "0000…0007", 64 characters
 * seedOf(undefined); // a random one, from the operating system
 */
export function seedOf(typed: string | undefined): string {
  if (typed === undefined) {
    return randomBytes(SEED_BYTES).toString("hex");
  }
  return /^\d+$/.test(typed) ? typed.padStart(SEED_LENGTH, "0") : typed;
}

/**
 * A short seed, to show in a command that repeats the game. It is easy to
 * guess, so it is only for a game against bots.
 *
 * @example
 * drawShortSeed(); // "482913"
 */
export function drawShortSeed(): string {
  return String(randomInt(1, LARGEST_SHORT_SEED + 1));
}
