// The public entry of the core, "mystery-game-client/core": what an app needs
// to play a game with its own look. It prints nothing. An app reaches the core
// only through these names.

// The games to start.
export {
  FIRST_RESPONDER_POSITION,
  GUESSER_POSITION,
  finalAnswerGame,
  guessGame,
  guessingResponseGame,
  matchGame,
} from "./game-choices.ts";
export type { GameSizes, PlayBlocks } from "./game-choices.ts";
export { gameSetSizesOf } from "./game-set-sizes.ts";
export type { GameSetSizes } from "./game-set-sizes.ts";

// Playing one.
export {
  MoveStatus,
  lookAtGame,
  sendClientMove,
  startClientGame,
} from "./client-game.ts";
export type { ClientGame, GameUpdate, MoveResult } from "./client-game.ts";

// What to show.
export { secondsLeft } from "./game-facts.ts";
export type { GameFacts, GameWinner } from "./game-facts.ts";
export { TurnEventType, endsTurn, eventsOfTurn } from "./turn-events.ts";
export type {
  AnsweredEvent,
  GuessedEvent,
  NobodyShowedEvent,
  RanOutOfTimeEvent,
  ShowedEvent,
  ShownItem,
  SkippedEvent,
  TurnEvent,
} from "./turn-events.ts";

// The names of the engine that a move and a fact are written with, so an app
// needs no second import.
export {
  FinalAnswerAction,
  FinalAnswerOutcome,
  GuessAction,
  Hidden,
  PlayerStatus,
  ResponseType,
  isInvalid,
} from "mystery-game-engine";
export type {
  ChosenAction,
  GameSettings,
  Invalid,
  Item,
  Player,
  Response,
} from "mystery-game-engine";
