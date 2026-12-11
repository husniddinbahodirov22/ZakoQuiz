import { BotSkill, OptionKey, Player, QuizQuestion } from "../types/quiz";

export interface RoundScoreBreakdown {
  points: number;
  base: number;
  speedBonus: number;
  streakBonus: number;
  newStreak: number;
  isCorrect: boolean;
}

export function calculateKahootPoints(
  isCorrect: boolean,
  remainingTimeMs: number,
  totalTimeMs: number,
  previousStreak: number
): RoundScoreBreakdown {
  if (!isCorrect) {
    return {
      points: 0,
      base: 0,
      speedBonus: 0,
      streakBonus: 0,
      newStreak: 0,
      isCorrect: false,
    };
  }

  const ratio = totalTimeMs > 0 ? Math.max(0, Math.min(1, remainingTimeMs / totalTimeMs)) : 0;
  const base = 500;
  const speedBonus = Math.round(500 * ratio);
  const newStreak = previousStreak + 1;
  const streakBonus = newStreak >= 2 ? Math.min((newStreak - 1) * 100, 500) : 0;

  return {
    points: base + speedBonus + streakBonus,
    base,
    speedBonus,
    streakBonus,
    newStreak,
    isCorrect: true,
  };
}

export const BOT_PROFILES: { name: string; skill: BotSkill; color: string }[] = [
  { name: "Dilshod_JS", skill: "fast", color: "#3B82F6" },
  { name: "Madina_CSS", skill: "steady", color: "#EC4899" },
  { name: "Sardor_Py", skill: "fast", color: "#10B981" },
  { name: "Zarina_UI", skill: "steady", color: "#F59E0B" },
  { name: "Jasur_Dev", skill: "casual", color: "#8B5CF6" },
];

export const PLAYER_AVATAR_COLORS = [
  "#E21B3C",
  "#1368CE",
  "#D89E00",
  "#26890C",
  "#864CBF",
  "#0D9488",
  "#DB2777",
  "#EA580C",
];

export function createVirtualBots(count: number): Player[] {
  const safeCount = Math.max(3, Math.min(5, count));
  return BOT_PROFILES.slice(0, safeCount).map((bot, idx) => ({
    id: `bot-${idx + 1}`,
    name: bot.name,
    isBot: true,
    botSkill: bot.skill,
    score: 0,
    streak: 0,
    maxStreak: 0,
    correctCount: 0,
    lastRoundPoints: 0,
    lastRoundBase: 0,
    lastRoundSpeedBonus: 0,
    lastRoundStreakBonus: 0,
    lastRoundCorrect: null,
    lastSelectedOption: null,
    lastResponseTimeMs: null,
    avatarColor: bot.color,
  }));
}

export function simulateBotAnswer(
  question: QuizQuestion,
  bot: Player,
  totalTimeSec: number
): { selected: OptionKey; responseTimeMs: number } {
  const skill = bot.botSkill ?? "steady";
  const accuracy = skill === "fast" ? 0.8 : skill === "steady" ? 0.7 : 0.56;
  const isRight = Math.random() < accuracy;

  const allKeys: OptionKey[] = ["A", "B", "C", "D"];
  const wrongKeys = allKeys.filter((k) => k !== question.correctAnswer);
  const selected = isRight
    ? question.correctAnswer
    : wrongKeys[Math.floor(Math.random() * wrongKeys.length)];

  const minMs = skill === "fast" ? 1300 : skill === "steady" ? 2400 : 3500;
  const maxMs = Math.max(minMs + 1000, totalTimeSec * 1000 * (skill === "fast" ? 0.55 : 0.82));
  const responseTimeMs = Math.round(minMs + Math.random() * (maxMs - minMs));

  return { selected, responseTimeMs };
}

const ALL_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export function shuffleAllQuestionsOptions(questions: QuizQuestion[]): QuizQuestion[] {
  let prevKey: OptionKey | null = null;
  let prevPrevKey: OptionKey | null = null;

  return questions.map((q) => {
    const entries = ALL_KEYS.map((k) => ({
      text: q.options[k],
      isCorrect: k === q.correctAnswer,
    }));

    // Fisher-Yates shuffle
    for (let i = entries.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [entries[i], entries[j]] = [entries[j], entries[i]];
    }

    let correctIdx = entries.findIndex((e) => e.isCorrect);
    let newCorrectKey = ALL_KEYS[correctIdx];

    // Prevent 3 consecutive identical letters (e.g., A-A-A or B-B-B)
    if (prevKey === newCorrectKey && prevPrevKey === newCorrectKey) {
      const altIndices = [0, 1, 2, 3].filter((idx) => idx !== correctIdx);
      const swapWith = altIndices[Math.floor(Math.random() * altIndices.length)];
      [entries[correctIdx], entries[swapWith]] = [entries[swapWith], entries[correctIdx]];
      correctIdx = swapWith;
      newCorrectKey = ALL_KEYS[correctIdx];
    }

    prevPrevKey = prevKey;
    prevKey = newCorrectKey;

    return {
      ...q,
      options: {
        A: entries[0].text,
        B: entries[1].text,
        C: entries[2].text,
        D: entries[3].text,
      },
      correctAnswer: newCorrectKey,
    };
  });
}

