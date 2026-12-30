// The guessing response practice in How to play: the shared settings, and what plays it.
import { TUTORIAL_FIELDS } from "../shared/game/guess-game.ts";
import { playGuessingResponse } from "./play-guessing-response.ts";
import { text } from "../shared/view/texts.ts";
import type { FlowScreen } from "../shared/menu/flow-screen.ts";

export const GUESSING_RESPONSE_SCREEN: FlowScreen = {
  command: "play-guessing-response",
  title: text("guessingResponse.title"),
  fields: TUTORIAL_FIELDS,
  play: playGuessingResponse,
};
