// The screen of one flow in the menu: Play with the current settings, change
// the settings, or go back. Each flow supplies only data (see FlowScreen).
import { defaultOptions } from "../command-line/arguments.ts";
import {
  BACK,
  EXIT,
  waitForEnter,
  describeValue,
  noticeLines,
  runMenu,
  runSettings,
} from "./menu-widget.ts";
import { drawShortSeed } from "../game/seed.ts";
import { settingsBox } from "./settings-box.ts";
import { TIME_PRESETS, describeTime } from "../command-line/time-presets.ts";
import { text } from "../view/texts.ts";
import type { CommandContext } from "../../program/commands.ts";
import type { CommandOptions, SizeOptions } from "../command-line/arguments.ts";
import type { KeyTerminal } from "../terminal/key-terminal.ts";
import type {
  Leave,
  Menu,
  MenuItem,
  NumberField,
  SettingField,
  SettingValues,
  SettingsScreen,
  ToggleField,
} from "./menu-widget.ts";

/** The options of a command that a flow can offer as a setting. */
export type FlowOption =
  | keyof SizeOptions<number>
  | "seed"
  | "position"
  | "turn-time"
  | "response-time"
  | "debug";

/** What a flow tells the menu. */
export type FlowScreen = {
  /** Name of the command that plays it, such as play-final-answer. */
  readonly command: string;
  readonly title: string;
  /** Names are option names of the command line. */
  readonly fields: readonly SettingField<FlowOption>[];
  /** What the flow is, shown above its settings. */
  readonly about?: readonly string[];
  /** The engine's reason for the settings, or null: asked while they are chosen. */
  readonly refusal?: (options: CommandOptions) => string | null;
  /** @returns False when the engine refused the game, which was not played. */
  readonly play: (
    options: CommandOptions,
    context: CommandContext,
  ) => Promise<boolean>;
};

/** The line that says why the settings cannot be played, or null. */
export type Notice = (values: SettingValues) => string | null;

export type Session = {
  /** Paints an error where a user reads in color; a line stays as it is when left out. */
  readonly paintError?: ((line: string) => string) | undefined;
  readonly makeContext: (
    seed: string,
    terminal: KeyTerminal,
    debug: boolean,
  ) => CommandContext;
};

/** Fields every flow has. Each hint says what the setting changes. */
export const GLOBAL_FIELD: NumberField<FlowOption> = {
  name: "global",
  label: text("vocabulary.globalItemSet"),
  min: 0,
  hint: text("settingHints.global"),
};
export const PLAYERS_FIELD: NumberField<FlowOption> = {
  name: "players",
  label: text("vocabulary.players"),
  min: 0,
  hint: text("settingHints.players"),
};
export const FINAL_ANSWER_SET_FIELD: NumberField<FlowOption> = {
  name: "final-answer-set",
  label: text("vocabulary.finalAnswerSet"),
  min: 0,
  hint: text("settingHints.finalAnswerSet"),
};
export const PLAYER_SET_FIELD: NumberField<FlowOption> = {
  name: "player-set",
  label: text("vocabulary.playerSet"),
  min: 0,
  hint: text("settingHints.playerSet"),
};
export const SEED_FIELD: NumberField<FlowOption> = {
  name: "seed",
  label: text("vocabulary.seed"),
  min: 1,
  optional: true,
  hint: text("settingHints.seed"),
};

/** The blocks of a whole game: an empty one is left to the engine. */
export const POSITION_FIELD: NumberField<FlowOption> = {
  name: "position",
  label: text("menu.position"),
  min: 1,
  optional: true,
  hint: text("settingHints.position"),
};
/**
 * The Turn time and the Response time, picked from the presets. The turn
 * is never shorter than the response: changing one pushes the other.
 */
export const TIME_FIELDS: readonly NumberField<FlowOption>[] = [
  {
    name: "turn-time",
    label: text("menu.turnTime"),
    hint: text("settingHints.turnTime"),
    settle: keepTurnAtLeastResponse("response-time"),
    ...timeChoices(),
  },
  {
    name: "response-time",
    label: text("menu.responseTime"),
    hint: text("settingHints.responseTime"),
    settle: keepTurnAtLeastResponse("turn-time"),
    ...timeChoices(),
  },
];

/** The presets, as the only values of a time setting. */
function timeChoices(): Pick<NumberField, "min" | "choices" | "describe"> {
  return {
    min: 0,
    choices: TIME_PRESETS.map(({ seconds }) => seconds),
    describe: describeTime,
  };
}

/**
 * When the response is longer than the turn, the setting that did not move
 * takes the value of the one that did. Off is no limit, for both: a limited
 * turn pulls an Off response down to it, and an Off response pushes the turn
 * to Off.
 */
function keepTurnAtLeastResponse(
  follower: "turn-time" | "response-time",
): (values: SettingValues) => SettingValues {
  const leader = follower === "turn-time" ? "response-time" : "turn-time";
  return (values) => {
    const response = values["response-time"] ?? Infinity;
    const turn = values["turn-time"] ?? Infinity;
    if (turn >= response) {
      return values;
    }
    return { ...values, [follower]: values[leader] };
  };
}

export const DEBUG_FIELD: ToggleField<FlowOption> = {
  name: "debug",
  label: text("menu.debug"),
  min: 0,
  toggle: true,
  hint: text("settingHints.debug"),
};

/** What the user picks on the screen of a flow. */
type FlowChoice = "play" | "settings";

/**
 * Runs the flow's screen until the user goes back or exits.
 *
 * @example
 * await runFlowScreen(terminal, FINAL_ANSWER_SCREEN, session); // BACK or EXIT
 *
 * @param from The title of the screen Back returns to.
 * @returns BACK or EXIT.
 */
export async function runFlowScreen(
  terminal: KeyTerminal,
  flow: FlowScreen,
  session: Session,
  from?: string,
): Promise<Leave> {
  let values = startingValues(flow.fields);
  const notice = noticeOf(flow, session);
  for (;;) {
    const choice = await runMenu(
      terminal,
      flowMenu(flow, values, from, notice),
    );
    const next = await openChoice(terminal, flow, choice, values, session);
    if (typeof next === "symbol") {
      return next;
    }
    values = next;
  }
}

/** @returns The values to go on with, or BACK or EXIT. */
async function openChoice(
  terminal: KeyTerminal,
  flow: FlowScreen,
  choice: FlowChoice | Leave,
  values: SettingValues,
  session: Session,
): Promise<SettingValues | Leave> {
  if (typeof choice === "symbol") {
    return choice;
  }
  if (choice === "settings") {
    return editSettings(terminal, flow, values, noticeOf(flow, session));
  }
  return (await playFlow(terminal, flow, values, session)) ?? values;
}

/**
 * Shows the settings until the user goes back, which is the only action of
 * the screen: playing is done from the screen that opened it.
 *
 * @example
 * const next = await editSettings(terminal, flow, values); // values, or EXIT
 *
 * @param flow Its title names the screen, and its fields are the settings.
 * @param notice Says under the settings why they cannot be played.
 * @returns The values as edited, or EXIT.
 */
export async function editSettings(
  terminal: KeyTerminal,
  flow: Pick<FlowScreen, "title" | "fields">,
  values: SettingValues,
  notice?: Notice,
): Promise<SettingValues | typeof EXIT> {
  const edited = await runSettings(
    terminal,
    settingsScreen(flow, values, notice),
  );
  return edited.outcome === EXIT ? EXIT : edited.values;
}

/**
 * The command line that repeats a game, for a bug report or an
 * automated test. An empty option is left out: the command leaves it empty too.
 *
 * @example
 * formatRepeatCommand("play-final-answer", ["global", "players"], { global: 10, players: 4, seed: "7" });
 * // "mystery play-final-answer --global 10 --players 4 --seed 7"
 *
 * @param names Option names, in the order to show.
 */
export function formatRepeatCommand(
  command: string,
  names: readonly string[],
  options: Record<string, unknown>,
): string {
  const flags = names
    .filter((name) => options[name] !== undefined)
    .map((name) => `--${name} ${options[name]}`);
  return ["mystery", command, ...flags].join(" ");
}

/** The default of each setting. No seed is set, so each game draws one. */
export function startingValues(
  fields: readonly SettingField<FlowOption>[],
): SettingValues {
  const defaults = defaultOptions();
  return Object.fromEntries(
    fields.map(({ name }) => [
      name,
      name === "seed" ? undefined : defaults[name],
    ]),
  );
}

/** What the flow is, parted from the settings by a blank line. */
function aboutOf({ about }: FlowScreen): readonly string[] {
  return about === undefined ? [] : [...about, ""];
}

function flowMenu(
  flow: FlowScreen,
  values: SettingValues,
  from: string | undefined,
  notice: Notice,
): Menu<FlowChoice | Leave> {
  return {
    title: flow.title,
    details: [
      ...aboutOf(flow),
      ...summarize(flow.fields, values),
      ...noticeLines(notice(values)),
    ],
    items: [readyItem(), ...otherItems(from)],
  };
}

function otherItems(
  from: string | undefined,
): readonly MenuItem<FlowChoice | Leave>[] {
  const back = from === undefined ? "menu.backToMain" : "menu.backTo";
  return [
    { label: text("menu.settings"), value: "settings" },
    { label: text(back, { title: from }), value: BACK },
  ];
}

function readyItem(): MenuItem<FlowChoice> {
  return {
    label: text("menu.ready"),
    value: "play",
    hint: text("menu.playWithSettings"),
  };
}

/**
 * The current settings as a box.
 *
 * @example
 * summarize(flow.fields, values); // ["┌─ Game ───…", "│ Global Item Set  10 │", …]
 */
export function summarize(
  fields: readonly SettingField<FlowOption>[],
  values: SettingValues,
): readonly string[] {
  return settingsBox(
    fields.map((field) => ({
      name: field.name,
      label: field.label,
      value: describeValue(field, values[field.name]),
    })),
  );
}

function settingsScreen(
  flow: Pick<FlowScreen, "title" | "fields">,
  values: SettingValues,
  notice?: Notice,
): SettingsScreen<Leave> {
  return {
    ...(notice === undefined ? {} : { notice }),
    title: text("menu.settingsTitle", { title: flow.title }),
    fields: flow.fields,
    actions: [
      { label: text("menu.backTo", { title: flow.title }), value: BACK },
    ],
    values,
  };
}

/**
 * What the engine says of the settings as they are now, as one error line.
 * The seed is only checked when it is set: a drawn one is always valid.
 *
 * @example
 * noticeOf(MATCH_SCREEN, session)({ players: 1 }); // "Cannot play: at least 2 players are needed"
 */
export function noticeOf(
  flow: Pick<FlowScreen, "refusal">,
  session: Pick<Session, "paintError">,
): Notice {
  const paint = session.paintError ?? ((line: string) => line);
  return (values) => {
    const reason = flow.refusal?.(optionsOf(values, () => "1")) ?? null;
    return reason === null ? null : paint(text("play.cannotPlay", { reason }));
  };
}

/**
 * Plays one game. With no seed set, one is drawn so it can be
 * repeated. Then it waits, so the user can read the end, before the menu
 * comes back.
 *
 * A game that was refused prints only why, with no Repeat line: there is
 * nothing to repeat. The screen still waits for Enter, so the reason is read
 * before the menu is drawn again.
 *
 * @returns EXIT on Ctrl+C; null when the flow
 *   screen comes back.
 */
export async function playFlow(
  terminal: KeyTerminal,
  flow: FlowScreen,
  values: SettingValues,
  session: Session,
): Promise<typeof EXIT | null> {
  const options = optionsOf(values);
  const { seed, debug } = options;
  terminal.print("");
  const context = session.makeContext(seed, terminal, debug);
  const played = await flow.play(options, context);
  terminal.print("");
  if (!played) {
    return waitToReturn(terminal);
  }
  terminal.print(text("menu.repeat", { command: repeatOf(flow, options) }));
  terminal.print("");
  return waitToReturn(terminal);
}

/** Holds the screen until Enter, so the end or the reason can be read. */
async function waitToReturn(
  terminal: KeyTerminal,
): Promise<typeof EXIT | null> {
  const after = await waitForEnter(terminal);
  terminal.print("");
  return after === EXIT ? EXIT : null;
}

/** The options of the command, with the settings that the screen offers. */
function optionsOf(
  values: SettingValues,
  drawSeed: () => string = drawShortSeed,
): CommandOptions & { readonly seed: string } {
  return {
    ...defaultOptions(),
    ...sizesIn(values),
    position: numberIn(values, "position"),
    "turn-time": numberIn(values, "turn-time"),
    "response-time": numberIn(values, "response-time"),
    seed: numberIn(values, "seed")?.toString() ?? drawSeed(),
    debug: values.debug === true,
  };
}

/** A size that the screen does not offer keeps its default. */
function sizesIn(values: SettingValues): SizeOptions<number> {
  const defaults = defaultOptions();
  const sizeIn = (name: keyof SizeOptions<number>) =>
    numberIn(values, name) ?? defaults[name];
  return {
    global: sizeIn("global"),
    "final-answer-set": sizeIn("final-answer-set"),
    players: sizeIn("players"),
    "player-set": sizeIn("player-set"),
  };
}

function numberIn(values: SettingValues, name: FlowOption): number | undefined {
  const value = values[name];
  return typeof value === "number" ? value : undefined;
}

/** The seed goes last, then the debug flag, which takes no value. */
function repeatOf(flow: FlowScreen, options: CommandOptions): string {
  const sizes = flow.fields
    .filter(({ name, toggle }) => !toggle && name !== "seed")
    .map(({ name }) => name);
  const command = formatRepeatCommand(
    flow.command,
    [...sizes, "seed"],
    options,
  );
  return options.debug ? `${command} --debug` : command;
}
