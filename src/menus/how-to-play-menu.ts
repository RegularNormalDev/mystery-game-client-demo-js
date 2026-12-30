// How to play: a short overview of the game, the settings of the practices,
// then one practice per action. Each practice plays as the command does;
// this file only says what each action is.
import { FINAL_ANSWER_SCREEN } from "../final-answer/final-answer-screen.ts";
import { GUESS_SCREEN } from "../guess/guess-screen.ts";
import { GUESSING_RESPONSE_SCREEN } from "../guessing-response/guessing-response-screen.ts";
import { finalAnswerGameOf, refusalOf } from "../shared/game/client-games.ts";
import { TUTORIAL_FIELDS } from "../shared/game/guess-game.ts";
import {
  editSettings,
  noticeOf,
  playFlow,
  startingValues,
  summarize,
} from "../shared/menu/flow-screen.ts";
import { BACK, noticeLines, runMenu } from "../shared/menu/menu-widget.ts";
import { text } from "../shared/view/texts.ts";
import type {
  Leave,
  Menu,
  MenuItem,
  SettingValues,
} from "../shared/menu/menu-widget.ts";
import type {
  FlowScreen,
  Notice,
  Session,
} from "../shared/menu/flow-screen.ts";
import type { KeyTerminal } from "../shared/terminal/key-terminal.ts";

const TITLE = text("howToPlay.title");

/** What the menu opens: the shared settings, or the practice of an action. */
type HowToPlayChoice = FlowScreen | "settings" | Leave;

/** The practices, in the order of the menu. */
const PRACTICES: readonly {
  readonly screen: FlowScreen;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    screen: FINAL_ANSWER_SCREEN,
    label: text("howToPlay.actions.finalAnswer"),
    hint: text("howToPlay.hints.finalAnswer"),
  },
  {
    screen: GUESS_SCREEN,
    label: text("howToPlay.actions.guess"),
    hint: text("howToPlay.hints.guess"),
  },
  {
    screen: GUESSING_RESPONSE_SCREEN,
    label: text("howToPlay.actions.guessingResponse"),
    hint: text("howToPlay.hints.guessingResponse"),
  },
];

/** The settings the three practices share. */
const SETTINGS_SCREEN: Pick<FlowScreen, "title" | "fields" | "refusal"> = {
  title: TITLE,
  fields: TUTORIAL_FIELDS,
  // What every practice refuses; one that also refuses a seat says so when it starts.
  refusal: (options) =>
    refusalOf(finalAnswerGameOf(options), options.seed ?? 1),
};

const SETTINGS_ITEM: MenuItem<HowToPlayChoice> = {
  label: text("menu.settings"),
  value: "settings",
  hint: text("howToPlay.settingsHint"),
};

const PRACTICE_ITEMS: readonly MenuItem<HowToPlayChoice>[] = PRACTICES.map(
  ({ screen, label, hint }) => ({ label, value: screen, hint }),
);

function howToPlayMenu(
  values: SettingValues,
  notice: Notice,
): Menu<HowToPlayChoice> {
  const overview = text("howToPlay.overview").split("\n");
  return {
    title: TITLE,
    details: [
      ...overview,
      "",
      ...summarize(TUTORIAL_FIELDS, values),
      ...noticeLines(notice(values)),
    ],
    items: [
      SETTINGS_ITEM,
      ...PRACTICE_ITEMS,
      { label: text("menu.backToMain"), value: BACK },
    ],
  };
}

/**
 * Shows How to play until the user goes back or leaves the program. Its
 * settings are one set for the three practices, which start at once.
 *
 * @example
 * await runHowToPlay(terminal, session); // BACK or EXIT
 */
export async function runHowToPlay(
  terminal: KeyTerminal,
  session: Session,
): Promise<Leave> {
  let values = startingValues(TUTORIAL_FIELDS);
  const notice = noticeOf(SETTINGS_SCREEN, session);
  for (;;) {
    const choice = await runMenu(terminal, howToPlayMenu(values, notice));
    const next = await openChoice(terminal, choice, values, session, notice);
    if (typeof next === "symbol") {
      return next;
    }
    values = next;
  }
}

/** @returns The values to go on with, or BACK or EXIT. */
async function openChoice(
  terminal: KeyTerminal,
  choice: HowToPlayChoice,
  values: SettingValues,
  session: Session,
  notice: Notice,
): Promise<SettingValues | Leave> {
  if (typeof choice === "symbol") {
    return choice;
  }
  if (choice === "settings") {
    return editSettings(terminal, SETTINGS_SCREEN, values, notice);
  }
  return (await playFlow(terminal, choice, values, session)) ?? values;
}
