import { OptionKey, QuizQuestion, TimeLimitSeconds } from "./quiz";

export type RoomPhase =
  | "LOBBY"
  | "COUNTDOWN"
  | "QUESTION"
  | "ROUND_SUMMARY"
  | "PODIUM";

export interface RoomPlayerPublic {
  id: string;
  name: string;
  avatarColor: string;
  connected: boolean;
  score: number;
  streak: number;
  correctCount: number;
  hasAnsweredCurrent: boolean;
  lastRoundPoints: number;
  lastRoundBase: number;
  lastRoundSpeedBonus: number;
  lastRoundStreakBonus: number;
  lastRoundCorrect: boolean | null;
  lastSelectedOption: OptionKey | null;
}

export interface RoomQuestionPublic {
  id: string;
  number: number;
  question: string;
  options: Record<OptionKey, string>;
  // Only populated in ROUND_SUMMARY or for the host preview
  correctAnswer?: OptionKey;
}

export interface RoomSnapshot {
  pin: string;
  sourceLabel: string;
  phase: RoomPhase;
  timeLimit: TimeLimitSeconds;
  countdownValue: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  serverNow: number;
  currentQuestion: RoomQuestionPublic | null;
  answeredCount: number;
  totalPlayers: number;
  optionCounts: Record<OptionKey, number>;
  players: RoomPlayerPublic[];
}

export type ClientWsMessage =
  | {
      type: "host:create_room";
      questions: QuizQuestion[];
      timeLimit: TimeLimitSeconds;
      sourceLabel: string;
    }
  | {
      type: "host:reconnect";
      pin: string;
      hostToken: string;
    }
  | {
      type: "host:start_game";
      pin: string;
    }
  | {
      type: "host:next_question";
      pin: string;
    }
  | {
      type: "host:kick_player";
      pin: string;
      playerId: string;
    }
  | {
      type: "host:replay";
      pin: string;
    }
  | {
      type: "host:close_room";
      pin: string;
    }
  | {
      type: "player:check_pin";
      pin: string;
    }
  | {
      type: "player:join";
      pin: string;
      name: string;
    }
  | {
      type: "player:reconnect";
      pin: string;
      playerId: string;
    }
  | {
      type: "player:submit_answer";
      pin: string;
      playerId: string;
      questionIndex: number;
      option: OptionKey;
    };

export type ServerWsMessage =
  | {
      type: "room:created";
      pin: string;
      hostToken: string;
      snapshot: RoomSnapshot;
    }
  | {
      type: "pin:status";
      valid: boolean;
      pin: string;
      questionCount?: number;
      phase?: RoomPhase;
      error?: string;
    }
  | {
      type: "player:joined";
      pin: string;
      playerId: string;
      name: string;
      snapshot: RoomSnapshot;
    }
  | {
      type: "room:state";
      snapshot: RoomSnapshot;
    }
  | {
      type: "room:closed";
      reason: string;
    }
  | {
      type: "error";
      message: string;
    };
