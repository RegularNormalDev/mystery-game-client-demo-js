// The public entry of the core, "mystery-game-client/core": what an app needs
// to play a game with its own look. It prints nothing. An app reaches the core
// only through these names.

// The games to start.
export {
  FIRST_RESPONDER_POSITION,
  GUESSER_POSITION,
  finalAnswerGame,
  groupGame,
  guessGame,
  guessingResponseGame,
  matchGame,
} from "./game-choices.ts";
export type { GameSizes, GroupBlocks, PlayBlocks } from "./game-choices.ts";
export { gameSetSizesOf } from "./game-set-sizes.ts";
export type { GameSetSizes } from "./game-set-sizes.ts";

// Playing one.
export {
  MoveStatus,
  joinClientGame,
  lookAtGame,
  sendClientMove,
  startClientGame,
} from "./client-game.ts";
export type { ClientGame, GameUpdate, MoveResult } from "./client-game.ts";

// Stopping it, and who plays each seat now.
export {
  markPlayerAway,
  markPlayerPresent,
  pauseGame,
  reclaimPlayerSeat,
  replacePlayerWithBot,
  resumeGame,
  tickGame,
} from "./game-control.ts";

// Going on later, and showing it again.
export { restoreClientGame, saveClientGame } from "./saved-game.ts";
export type { SavedGame } from "./saved-game.ts";
export { lookAtReplay, replaySteps } from "./game-replay.ts";

// Several people at one table, and what happens when one of them goes away.
export { AwayChoice } from "./away-vote.ts";
export type { AwayChoiceName } from "./away-vote.ts";
export {
  BallotStatus,
  castVote,
  endWait,
  openTable,
  pauseTable,
  playerIsBack,
  playerLeft,
  resumeTable,
  tableFacts,
  tickTable,
} from "./game-table.ts";
export type {
  BallotStatusName,
  GameTable,
  TableFacts,
  TablePerson,
  TableRules,
  VoteResult,
} from "./game-table.ts";

// One game on several machines: the host plays it, the guests see it.
export {
  ActionName,
  GuestMessageType,
  HostMessageType,
  NotDoneStatus,
} from "./game-messages.ts";
export type {
  ActionNameText,
  GuestMessage,
  HostMessage,
  NotDoneMessage,
  UpdateMessage,
} from "./game-messages.ts";
export { receiveFromGuest, updateLetters } from "./table-host.ts";
export type { Letter } from "./table-host.ts";
export {
  mainActionMessage,
  openGuest,
  receiveFromHost,
  responseMessage,
  voteMessage,
} from "./table-guest.ts";
export type { GuestGame, GuestUpdate } from "./table-guest.ts";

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
  WasAwayEvent,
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
  SeatState,
  isInvalid,
} from "mystery-game-engine";
export type {
  Check,
  ChosenAction,
  GameSettings,
  Invalid,
  Item,
  Player,
  PlayerId,
  ReplayLog,
  Response,
  SeatView,
} from "mystery-game-engine";
