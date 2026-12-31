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
      "SeatState",
      "TurnEventType",
      "endsTurn",
      "eventsOfTurn",
      "finalAnswerGame",
      "gameSetSizesOf",
      "groupGame",
      "guessGame",
      "guessingResponseGame",
      "isInvalid",
      "joinClientGame",
      "lookAtGame",
      "lookAtReplay",
      "markPlayerAway",
      "markPlayerPresent",
      "matchGame",
      "pauseGame",
      "reclaimPlayerSeat",
      "replacePlayerWithBot",
      "replaySteps",
      "restoreClientGame",
      "resumeGame",
      "saveClientGame",
      "secondsLeft",
      "sendClientMove",
      "startClientGame",
      "tickGame",
    ]);
  });
});
