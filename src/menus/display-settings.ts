// The home menu's Settings: how fast games unroll, and whether their output
// uses color and emoji, for the whole run. The flows' own Settings choose what is
// played; these only how it is shown.
import { ANIMATION_SPEEDS, describeSpeed } from "../shared/view/animation.ts";
import { BACK, EXIT, runSettings } from "../shared/menu/menu-widget.ts";
import type {
  Leave,
  NumberField,
  SettingField,
  SettingValues,
  ToggleField,
} from "../shared/menu/menu-widget.ts";
import { text } from "../shared/view/texts.ts";
import type { KeyTerminal } from "../shared/terminal/key-terminal.ts";
import type { AnimationSetting } from "../shared/view/animation.ts";

const ANIMATION_FIELD: NumberField = {
  name: "animation",
  label: text("menu.animation"),
  min: 0,
  choices: ANIMATION_SPEEDS,
  describe: describeSpeed,
  hint: text("settingHints.animation"),
};
const COLOR_FIELD: ToggleField = {
  name: "color",
  label: text("menu.color"),
  min: 0,
  toggle: true,
  hint: text("settingHints.color"),
};
const EMOJI_FIELD: ToggleField = {
  name: "emoji",
  label: text("menu.emoji"),
  min: 0,
  toggle: true,
  hint: text("settingHints.emoji"),
};

/** The settings of the whole run, in screen order. */
export const HOME_SETTING_FIELDS: readonly SettingField[] = [
  ANIMATION_FIELD,
  COLOR_FIELD,
  EMOJI_FIELD,
];

/** The values the screen starts from. */
function currentValues(setting: AnimationSetting): SettingValues {
  return {
    animation: setting.speed(),
    color: setting.color(),
    emoji: setting.emoji(),
  };
}

/** Keeps what was chosen for the rest of the run. */
function keep(setting: AnimationSetting, values: SettingValues): void {
  if (typeof values.animation === "number") {
    setting.setSpeed(values.animation);
  }
  setting.setColor(values.color === true);
  setting.setEmoji(values.emoji === true);
}

/**
 * Shows the settings; going back keeps what was chosen.
 *
 * @example
 * await runDisplaySettings(terminal, session.animation); // BACK or EXIT
 */
export async function runDisplaySettings(
  terminal: KeyTerminal,
  setting: AnimationSetting,
): Promise<Leave> {
  const { outcome, values } = await runSettings(terminal, {
    title: text("menu.settings"),
    fields: HOME_SETTING_FIELDS,
    actions: [{ label: text("menu.backToMain"), value: BACK }],
    values: currentValues(setting),
  });
  if (outcome === EXIT) {
    return EXIT;
  }
  keep(setting, values);
  return BACK;
}
