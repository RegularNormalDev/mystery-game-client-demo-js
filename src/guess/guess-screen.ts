// The guess practice in How to play: the shared settings, and what plays it.
import { TUTORIAL_FIELDS } from "../shared/game/guess-game.ts";
import { text } from "../shared/view/texts.ts";
import { playGuess } from "./play-guess.ts";
import type { FlowScreen } from "../shared/menu/flow-screen.ts";

export const GUESS_SCREEN: FlowScreen = {
  command: "play-guess",
  title: text("guess.title"),
  fields: TUTORIAL_FIELDS,
  play: playGuess,
};
