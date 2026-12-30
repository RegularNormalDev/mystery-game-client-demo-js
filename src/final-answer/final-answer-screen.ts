// The final answer practice in How to play: its settings are the shared ones,
// and what plays it.
import { TUTORIAL_FIELDS } from "../shared/game/guess-game.ts";
import { playFinalAnswerMatch } from "./play-final-answer.ts";
import { text } from "../shared/view/texts.ts";
import type { FlowScreen } from "../shared/menu/flow-screen.ts";

export const FINAL_ANSWER_SCREEN: FlowScreen = {
  command: "play-final-answer",
  title: text("finalAnswer.title"),
  fields: TUTORIAL_FIELDS,
  play: playFinalAnswerMatch,
};
