// The current settings of a screen, drawn as a box: grouped, with the values
// lined up, so they read as a list and not as one long line.
import { text } from "../view/texts.ts";

/** One setting to show. */
export type SettingRow = {
  /** The option name of the setting, which says its group. */
  readonly name: string;
  readonly label: string;
  /** The words for its value. */
  readonly value: string;
};

type Group = "sizes" | "you" | "run";

const GROUPS: readonly Group[] = ["sizes", "you", "run"];
const GROUP_OF: Readonly<Record<string, Group>> = {
  global: "sizes",
  players: "sizes",
  "final-answer-set": "sizes",
  "player-set": "sizes",
  position: "you",
  "turn-time": "you",
  "response-time": "you",
};
const TITLES: Readonly<Record<Group, string>> = {
  sizes: text("menu.boxGroups.sizes"),
  you: text("menu.boxGroups.you"),
  run: text("menu.boxGroups.run"),
};
const GAP = 2;

/**
 * @example
 * settingsBox([{ name: "global", label: "Global Item Set", value: "10" }]);
 * // ["┌─ Game ─────────────┐", "│ Global Item Set  10 │", "└─────────────────────┘"]
 *
 * @param rows In the order to show; a group without rows is left out.
 */
export function settingsBox(rows: readonly SettingRow[]): readonly string[] {
  const groups = GROUPS.map((group) => ({
    title: TITLES[group],
    rows: rows.filter(({ name }) => (GROUP_OF[name] ?? "run") === group),
  })).filter(({ rows: inGroup }) => inGroup.length > 0);
  const labelWidth = widest(rows.map(({ label }) => label));
  const valueWidth = widest(rows.map(({ value }) => value));
  const titleWidth = widest(groups.map(({ title }) => title)) + "─ ".length + 1;
  const inner = Math.max(labelWidth + GAP + valueWidth, titleWidth) + 2;
  const lines = groups.flatMap(({ title, rows: inGroup }, index) => [
    rule(index === 0 ? "┌" : "├", index === 0 ? "┐" : "┤", inner, title),
    ...inGroup.map(({ label, value }) => {
      const cells = `${label.padEnd(labelWidth + GAP)}${value}`;
      return `│ ${cells.padEnd(inner - 2)} │`;
    }),
  ]);
  return [...lines, `└${"─".repeat(inner)}┘`];
}

/** A line with the title of a group in it. */
function rule(left: string, right: string, inner: number, title: string) {
  const head = `─ ${title} `;
  return `${left}${head}${"─".repeat(inner - head.length)}${right}`;
}

function widest(words: readonly string[]): number {
  return Math.max(0, ...words.map((word) => word.length));
}
