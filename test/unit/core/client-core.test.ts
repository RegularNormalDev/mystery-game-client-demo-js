import assert from "node:assert/strict";
import { describe, test } from "node:test";

import * as core from "mystery-game-client/core";

describe("the public entry of the core", () => {
  test("an app imports these names, and no others", () => {
    assert.deepEqual(Object.keys(core).sort(), [
      "FIRST_RESPONDER_POSITION",
      "FinalAnswerAction",
      "FinalAnswerOutcome",
      "GUESSER_POSITION",
      "GuessAction",
      "Hidden",
      "MoveStatus",
      "PlayerStatus",
      "ResponseType",
      "TurnEventType",
      "endsTurn",
      "eventsOfTurn",
      "finalAnswerGame",
      "gameSetSizesOf",
      "guessGame",
      "guessingResponseGame",
      "isInvalid",
      "lookAtGame",
      "matchGame",
      "secondsLeft",
      "sendClientMove",
      "startClientGame",
    ]);
  });
});
