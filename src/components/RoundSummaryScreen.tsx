import React, { useEffect } from "react";
import { ArrowRight, CheckCircle2, Clock, Flame, Trophy, XCircle } from "lucide-react";
import { LobbyMode, Player, QuizQuestion } from "../types/quiz";
import { FormattedQuizText } from "../utils/codeFormatter";
import { GeometricShape, OPTION_META } from "./GeometricShape";
import { soundEngine } from "../utils/sound";

interface RoundSummaryScreenProps {
  question: QuizQuestion;
  questionIndex: number;
  totalQuestions: number;
  mode: LobbyMode;
  players: Player[];
  onNextQuestion: () => void;
}

export const RoundSummaryScreen: React.FC<RoundSummaryScreenProps> = ({
  question,
  questionIndex,
  totalQuestions,
  mode,
  players,
  onNextQuestion,
}) => {
  const isLast = questionIndex + 1 >= totalQuestions;
  const sortedLeaderboard = [...players].sort((a, b) => b.score - a.score);
  const humanPlayer = players.find((p) => !p.isBot);
  const correctMeta = OPTION_META[question.correctAnswer];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        soundEngine.playClick();
        onNextQuestion();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onNextQuestion]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#3B108C] via-[#280A64] to-[#17053C] flex flex-col px-4 sm:px-8 py-6">
      <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col justify-center space-y-6">
        {/* Result Banner */}
        {mode === "solo_bots" && humanPlayer ? (
          <div
            className={`rounded-2xl p-6 text-white shadow-xl border ${
              humanPlayer.lastRoundCorrect
                ? "bg-emerald-600/95 border-emerald-400/50"
                : humanPlayer.lastSelectedOption === null
                ? "bg-amber-600/95 border-amber-400/50"
                : "bg-rose-600/95 border-rose-400/50"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4">
                {humanPlayer.lastRoundCorrect ? (
                  <CheckCircle2 className="w-11 h-11 shrink-0" />
                ) : humanPlayer.lastSelectedOption === null ? (
                  <Clock className="w-11 h-11 shrink-0" />
                ) : (
                  <XCircle className="w-11 h-11 shrink-0" />
                )}
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                    {humanPlayer.lastRoundCorrect
                      ? "To‘g‘ri javob!"
                      : humanPlayer.lastSelectedOption === null
                      ? "Vaqt tugadi!"
                      : "Noto‘g‘ri javob"}
                  </h2>
                  {humanPlayer.lastRoundCorrect ? (
                    <p className="text-sm text-white/90 mt-1 tabular-nums">
                      {humanPlayer.lastRoundBase} asosiy + {humanPlayer.lastRoundSpeedBonus} tezkorlik
                      {humanPlayer.lastRoundStreakBonus > 0
                        ? ` + ${humanPlayer.lastRoundStreakBonus} seriya bonusi`
                        : ""}
                    </p>
                  ) : (
                    <p className="text-sm text-white/90 mt-1">
                      Bu raundda 0 ball · Seriya qayta tiklandi
                    </p>
                  )}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="font-display text-3xl font-extrabold tabular-nums">
                  +{humanPlayer.lastRoundPoints} ball
                </div>
                {humanPlayer.streak >= 2 && (
                  <div className="inline-flex items-center gap-1 text-sm font-bold text-amber-200 mt-0.5 tabular-nums">
                    <Flame className="w-4 h-4 fill-amber-300 text-amber-300" />
                    <span>{humanPlayer.streak} ta ketma-ket to‘g‘ri</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl p-6 bg-white/10 border border-white/20 text-white text-center">
            <p className="text-sm font-semibold text-purple-200 tabular-nums">
              Savol {questionIndex + 1} / {totalQuestions} yakunlandi
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
              Raund natijalari va joriy reyting
            </h2>
          </div>
        )}

        {/* Correct Answer Highlight */}
        <div className="bg-white text-[#1E1633] rounded-2xl p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-500">To‘g‘ri javob varianti:</p>
            <p className="text-sm text-slate-700 font-medium">
              <FormattedQuizText text={question.question} variant="compact" />
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-3 px-4 py-2.5 rounded-xl text-white font-bold shrink-0 ${correctMeta.bg}`}
          >
            <GeometricShape option={question.correctAnswer} className="w-5 h-5" />
            <span className="font-display text-base">
              {question.correctAnswer}:{" "}
              <FormattedQuizText
                text={question.options[question.correctAnswer]}
                variant="option"
              />
            </span>
          </div>
        </div>

        {/* Live Leaderboard */}
        <div className="bg-white text-[#1E1633] rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-lg font-bold">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Joriy reyting</span>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {sortedLeaderboard.length} ishtirokchi
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
            {sortedLeaderboard.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between px-6 py-3.5 ${
                  !p.isBot && mode === "solo_bots" ? "bg-purple-50" : ""
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-display font-bold text-sm tabular-nums shrink-0 ${
                      idx === 0
                        ? "bg-amber-400 text-amber-950"
                        : idx === 1
                        ? "bg-slate-300 text-slate-800"
                        : idx === 2
                        ? "bg-amber-700 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: p.avatarColor }}
                    aria-hidden="true"
                  />
                  <span className="font-bold text-slate-900 truncate">
                    {p.name}
                    {!p.isBot && mode === "solo_bots" ? " (Siz)" : ""}
                  </span>
                  {p.streak >= 2 && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-amber-600 tabular-nums">
                      <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {p.streak}x
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0 tabular-nums">
                  <span
                    className={`text-xs font-bold ${
                      p.lastRoundPoints > 0 ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {p.lastRoundPoints > 0 ? `+${p.lastRoundPoints}` : "+0"}
                  </span>
                  <span className="font-display font-extrabold text-base sm:text-lg text-[#1E1633] min-w-[74px] text-right">
                    {p.score}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Next Action */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNextQuestion();
            }}
            className="inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-xl transition-transform active:translate-y-0.5 cursor-pointer"
          >
            <span>{isLast ? "Yakuniy natijalarni ko‘rish" : "Keyingi savol"}</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
