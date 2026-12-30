// What the client knows before each prompt, drawn as a box: the sets, what was
// shown to its guesses player by player, and the guess waiting for a response.
// The right edge stays open: a Global Item Set can be longer than the
// terminal, and padding it would wrap badly.
import { text } from "../view/texts.ts";

/** The items one player showed to the client's guesses. */
export type ShownRow = {
  readonly position: number;
  readonly items: readonly number[];
};

/** What the box says. */
export type GameView = {
  readonly globalItems: readonly number[];
  readonly ownItems: readonly number[];
  /** In order of position; null leaves the row out, as in a game without guesses. */
  readonly shown: readonly ShownRow[] | null;
  /** The guess waiting for a response; null on the client's own turn. */
  readonly asked: ShownRow | null;
};

/** A titled part of the box, and its rows. */
type Part = { readonly title: string; readonly rows: readonly string[] };

/** Makes words stand out: bold on a terminal, as they are in a pipe. */
type Emphasis = (words: string) => string;

// eslint-disable-next-line no-control-regex -- escape codes are what it removes
const ANSI = /\u001b\[[0-9;]*m/g;
const SEPARATOR = " · ";
const SIDE = "│ ";
/** Two empty rows set the guess to respond to apart from what is known. */
const GAP = ["│", "│"];
const MIN_RULE = 32;

/**
 * @example
 * gameBox({ globalItems: [1, 2, 3], ownItems: [3], shown: [], asked: null });
 * // ["┌─ Your view ──────────────────", "│ Global Item Set  1 2 3", …, "└────────────────────────────────"]
 */
export function gameBox(
  view: GameView,
  strong: Emphasis = (words) => words,
): readonly string[] {
  const parts = partsOf(view, strong);
  const lengths = parts
    .flatMap(({ rows }) => rows)
    .map((row) => row.replace(ANSI, "").length);
  const width = Math.max(MIN_RULE, SIDE.length + Math.max(...lengths));
  const drawn = parts.flatMap(({ title, rows }, index) => [
    ...(index === 0 ? [] : GAP),
    rule(index === 0 ? "┌" : "├", title, width),
    ...rows.map((row) => `${SIDE}${row}`),
  ]);
  return [...drawn, `└${"─".repeat(width)}`];
}

/** The parts of the box: what is known, then the guess to respond to. */
function partsOf(view: GameView, strong: Emphasis): readonly Part[] {
  const digits = String(Math.max(0, ...view.globalItems)).length;
  const layout = { digits, strong };
  const known = [...knownRows(view, digits), ...shownRows(view.shown, layout)];
  return [
    { title: text("gameBox.view"), rows: known },
    ...askedPart(view, layout),
  ];
}

/** The part for the guess waiting for a response: none on the client's own turn. */
function askedPart({ asked }: GameView, layout: Layout): readonly Part[] {
  if (asked === null) {
    return [];
  }
  const label = text("gameBox.guesses", { position: asked.position });
  const rows = [label, `  ${separated(asked.items, layout)}`];
  return [{ title: text("gameBox.respond"), rows }];
}

/** Both sets, their names lined up. */
function knownRows(
  { globalItems, ownItems }: GameView,
  digits: number,
): readonly string[] {
  const plain: Layout = { digits, strong: (words) => words };
  const labels = [text("gameBox.global"), text("gameBox.own")];
  const width = Math.max(...labels.map((label) => label.length));
  const [global = "", own = ""] = labels;
  return [
    `${global.padEnd(width)}  ${spaced(globalItems, plain)}`,
    `${own.padEnd(width)}  ${spaced(ownItems, plain)}`,
  ];
}

/** One line when nothing was shown; else a title and a row per player. */
function shownRows(
  shown: GameView["shown"],
  layout: Layout,
): readonly string[] {
  if (shown === null) {
    return [];
  }
  const label = text("gameBox.shown");
  if (shown.length === 0) {
    return [`${label}  ${text("gameBox.nothingYet")}`];
  }
  return [
    label,
    ...shown.map(
      ({ position, items }) =>
        `  ${text("gameBox.player", { position })}  ${separated(items, layout)}`,
    ),
  ];
}

/** How items are drawn: each in a cell as wide as the largest item. */
type Layout = { readonly digits: number; readonly strong: Emphasis };

/** One item, right-aligned in its cell; only the number is emphasized. */
function cell(item: number, { digits, strong }: Layout): string {
  const number = String(item);
  return `${" ".repeat(Math.max(0, digits - number.length))}${strong(number)}`;
}

/** Items in cells with a mark between them, so two items never read as one number. */
function separated(items: readonly number[], layout: Layout): string {
  return items.map((item) => cell(item, layout)).join(SEPARATOR);
}

/** Items in cells with a space between them, so a set lines up like the rows below. */
function spaced(items: readonly number[], layout: Layout): string {
  return items.map((item) => cell(item, layout)).join(" ");
}

/** A line that opens a part, with its title. */
function rule(corner: string, title: string, width: number): string {
  const head = `─ ${title} `;
  return `${corner}${head}${"─".repeat(Math.max(0, width - head.length))}`;
}
