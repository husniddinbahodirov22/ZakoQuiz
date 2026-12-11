export type OptionKey = "A" | "B" | "C" | "D";

export interface QuestionEvaluation {
  id: string;
  isClear: boolean;
  clarityConfidence: number;
  topic: "html_css" | "javascript" | "programming_general" | "general_knowledge" | string;
  difficultyIndex: number;
  difficultyScore: number;
}

export interface QuizQuestion {
  id: string;
  number: number;
  question: string;
  options: Record<OptionKey, string>;
  correctAnswer: OptionKey;
  aiEval?: QuestionEvaluation;
}

export type BotSkill = "fast" | "steady" | "casual";

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  botSkill?: BotSkill;
  score: number;
  streak: number;
  maxStreak: number;
  correctCount: number;
  lastRoundPoints: number;
  lastRoundBase: number;
  lastRoundSpeedBonus: number;
  lastRoundStreakBonus: number;
  lastRoundCorrect: boolean | null;
  lastSelectedOption: OptionKey | null;
  lastResponseTimeMs: number | null;
  avatarColor: string;
}

export type GameState =
  | "TITLE_MENU"
  | "LOBBY"
  | "PLAYER_READY"
  | "PLAYING"
  | "ROUND_SUMMARY"
  | "PODIUM"
  | "HOST_LIVE"
  | "STUDENT_LIVE";

export type LobbyMode = "live_host" | "solo_bots" | "multiplayer";

export type TimeLimitSeconds = 15 | 20 | 30;
