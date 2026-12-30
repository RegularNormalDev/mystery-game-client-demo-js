// The colors of the lines that need a user's eye: errors and warnings. They
// are escape codes, not words, so they live here and not in texts.en.json,
// like the markers. Texts stay clean: the code that prints a line paints it.
import type { Terminal } from "../../program/commands.ts";

/** How each kind of line is painted. */
export type Palette = {
  /** A refusal: settings or a move the engine does not allow. */
  readonly error: (line: string) => string;
  /** Not wrong, but the user should notice: time ran out. */
  readonly warning: (line: string) => string;
  /** Words to stand out in a line, like the items of a player. */
  readonly strong: (words: string) => string;
};

const RESET = "\u001b[0m";
const BOLD = "\u001b[1m";
const BOLD_RED = "\u001b[1;31m";
/** 256-color orange, which xterm.js and most terminals draw. */
const ORANGE = "\u001b[38;5;208m";

const paint =
  (code: string) =>
  (line: string): string =>
    `${code}${line}${RESET}`;

/** Bold red errors, orange warnings. */
export const COLORS: Palette = Object.freeze({
  error: paint(BOLD_RED),
  warning: paint(ORANGE),
  strong: paint(BOLD),
});

/** Plain lines: pipes, scripts, tests, and a user who turned color off. */
export const NO_COLORS: Palette = Object.freeze({
  error: (line: string) => line,
  warning: (line: string) => line,
  strong: (words: string) => words,
});

/** What a line needs to be printed in color: where, and with which palette. */
type Painted = {
  readonly terminal: Pick<Terminal, "print">;
  readonly animation: { readonly colors: Palette };
};

/**
 * @example
 * printError(context, text("play.cannotPlay", { reason })); // bold red on a terminal a user reads
 */
export function printError(
  { terminal, animation }: Painted,
  line: string,
): void {
  terminal.print(animation.colors.error(line));
}

/**
 * @example
 * printWarning(context, text("play.timeUp")); // orange on a terminal a user reads
 */
export function printWarning(
  { terminal, animation }: Painted,
  line: string,
): void {
  terminal.print(animation.colors.warning(line));
}
