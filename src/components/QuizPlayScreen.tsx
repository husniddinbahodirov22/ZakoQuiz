import React, { useEffect, useRef, useState } from "react";
import { Check, Flame, LogOut, Volume2, VolumeX, X, ArrowRight } from "lucide-react";
import { LobbyMode, OptionKey, Player, QuizQuestion, TimeLimitSeconds } from "../types/quiz";
import { FormattedQuizText } from "../utils/codeFormatter";
import { GeometricShape, OPTION_META } from "./GeometricShape";
import { soundEngine } from "../utils/sound";

interface QuizPlayScreenProps {
  question: QuizQuestion;
  questionIndex: number;
  totalQuestions: number;
  timeLimit: TimeLimitSeconds;
  mode: LobbyMode;
  players: Player[];
  activePlayerIndex: number;
  isPlayerReadyCurtain: boolean;
  onConfirmPlayerReady: () => void;
  botsAnsweredCount: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onExitToHome: () => void;
  onSubmitAnswer: (selected: OptionKey | null, remainingTimeMs: number) => void;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export const QuizPlayScreen: React.FC<QuizPlayScreenProps> = ({
  question,
  questionIndex,
  totalQuestions,
  timeLimit,
  mode,
  players,
  activePlayerIndex,
  isPlayerReadyCurtain,
  onConfirmPlayerReady,
  botsAnsweredCount,
  isMuted,
  onToggleMute,
  onExitToHome,
  onSubmitAnswer,
}) => {
  const totalTimeMs = timeLimit * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalTimeMs);
  const [lockedOption, setLockedOption] = useState<OptionKey | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const startTimeRef = useRef<number>(performance.now());
  const submittedRef = useRef<boolean>(false);
  const lastWholeSecRef = useRef<number>(timeLimit);

  const activePlayer = players[activePlayerIndex];

  // Reset timer whenever question or active turn starts
  useEffect(() => {
    if (isPlayerReadyCurtain) return;

    startTimeRef.current = performance.now();
    submittedRef.current = false;
    lastWholeSecRef.current = timeLimit;
    setRemainingMs(totalTimeMs);
    setLockedOption(null);
    setHasSubmitted(false);

    let rafId = 0;
    const tick = (now: number) => {
      if (submittedRef.current) return;
      const elapsed = now - startTimeRef.current;
      const rem = Math.max(0, totalTimeMs - elapsed);
      setRemainingMs(rem);

      const wholeSec = Math.ceil(rem / 1000);
      if (wholeSec < lastWholeSecRef.current && wholeSec > 0) {
        lastWholeSecRef.current = wholeSec;
        if (wholeSec <= 5) {
          soundEngine.playTick(true);
        }
      }

      if (rem <= 0) {
        submittedRef.current = true;
        setHasSubmitted(true);
        soundEngine.playWrong();
        setTimeout(() => {
          onSubmitAnswer(null, 0);
        }, 650);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [question.id, activePlayerIndex, isPlayerReadyCurtain, totalTimeMs, timeLimit, onSubmitAnswer]);

  const handleSelect = (opt: OptionKey) => {
    if (submittedRef.current || isPlayerReadyCurtain) return;
    submittedRef.current = true;
    const elapsed = performance.now() - startTimeRef.current;
    const rem = Math.max(0, totalTimeMs - elapsed);

    setLockedOption(opt);
    setHasSubmitted(true);

    if (opt === question.correctAnswer) {
      soundEngine.playCorrect();
    } else {
      soundEngine.playWrong();
    }

    setTimeout(() => {
      onSubmitAnswer(opt, rem);
    }, 650);
  };

  // Keyboard shortcuts: 1-4 or A-D
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPlayerReadyCurtain) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          soundEngine.playClick();
          onConfirmPlayerReady();
        }
        return;
      }
      if (submittedRef.current) return;
      const k = e.key.toUpperCase();
      if (k === "1" || k === "A") handleSelect("A");
      else if (k === "2" || k === "B") handleSelect("B");
      else if (k === "3" || k === "C") handleSelect("C");
      else if (k === "4" || k === "D") handleSelect("D");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (isPlayerReadyCurtain && activePlayer) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#3B108C] via-[#2B0C6B] to-[#1A0644] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-white text-[#1E1633] rounded-2xl p-8 shadow-2xl space-y-6">
          <p className="text-sm font-semibold text-purple-700 tabular-nums">
            Savol {questionIndex + 1} / {totalQuestions} · Navbatdagi ishtirokchi
          </p>
          <div className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center text-white font-display text-2xl font-extrabold shadow-md" style={{ backgroundColor: activePlayer.avatarColor }}>
            {activePlayer.name.slice(0, 2).toUpperCase()}
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-extrabold text-[#1E1633]">
              {activePlayer.name}
            </h2>
            <p className="text-sm text-slate-600 tabular-nums">
              Joriy ball: <span className="font-bold text-slate-900">{activePlayer.score}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onConfirmPlayerReady();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg cursor-pointer"
          >
            <span>Tayyorman, savolni ko‘rsat</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    );
  }

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const ratio = Math.max(0, Math.min(1, remainingMs / totalTimeMs));
  const isUrgent = secondsLeft <= 5;
  const totalBots = players.filter((p) => p.isBot).length;

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#341070] to-[#1D0748] flex flex-col">
      {/* Top HUD Bar */}
      <header className="px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="bg-white/15 border border-white/20 rounded-xl px-4 py-2 font-display font-extrabold text-white text-base sm:text-lg tabular-nums">
            {questionIndex + 1} / {totalQuestions}
          </div>

          {activePlayer && (
            <div className="hidden sm:flex items-center gap-3 text-sm text-white/95">
              <span className="font-bold">{activePlayer.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-code font-bold tabular-nums">
                {activePlayer.score} ball
              </span>
              {activePlayer.streak >= 2 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-300 font-bold tabular-nums">
                    <Flame className="w-4 h-4 fill-amber-400 text-amber-400" />
                    {activePlayer.streak}x seriya
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {mode === "solo_bots" && (
            <div className="hidden md:block text-xs font-semibold text-purple-100/90 mr-2 tabular-nums">
              Javob berganlar: {botsAnsweredCount + (hasSubmitted ? 1 : 0)} / {1 + totalBots}
            </div>
          )}

          <div
            className={`min-w-[68px] text-center px-3.5 py-2 rounded-xl font-display font-extrabold text-lg tabular-nums transition-colors ${
              isUrgent
                ? "bg-[#E21B3C] text-white shadow-lg"
                : "bg-white text-[#1E1633] shadow-sm"
            }`}
          >
            {secondsLeft}s
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 cursor-pointer shrink-0"
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={onExitToHome}
            aria-label="O‘yindan chiqish"
            title="Bosh ekranga qaytish"
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/15 hover:bg-red-500/80 text-white border border-white/20 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Visual Decreasing Timer Progress Bar (Compositor scaleX) */}
      <div className="px-4 sm:px-8">
        <div className="w-full h-3 bg-black/30 rounded-full overflow-hidden">
          <div
            className={`h-full w-full origin-left rounded-full transition-colors duration-200 ${
              isUrgent ? "bg-[#E21B3C]" : ratio < 0.5 ? "bg-amber-400" : "bg-emerald-400"
            }`}
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
      </div>

      {/* Main Question & 4 Answer Grid */}
      <main className="flex-1 flex flex-col justify-between max-w-6xl w-full mx-auto px-4 sm:px-8 py-5 sm:py-7 gap-6">
        {/* Question Card */}
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full bg-white text-[#1E1633] rounded-2xl shadow-2xl p-6 sm:p-10 text-center">
            {mode === "multiplayer" && activePlayer && (
              <p className="text-xs font-bold text-purple-700 mb-3">
                Javob beruvchi: {activePlayer.name}
              </p>
            )}
            <h2 className="font-display text-xl sm:text-3xl font-bold text-[#1E1633] leading-snug">
              <FormattedQuizText text={question.question} variant="question" />
            </h2>
          </div>
        </div>

        {/* 4 Kahoot Colored Geometric Answer Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
          {OPTION_KEYS.map((key, idx) => {
            const meta = OPTION_META[key];
            const isSelected = lockedOption === key;
            const isCorrect = question.correctAnswer === key;

            let stateOpacity = "opacity-100";
            if (hasSubmitted) {
              if (mode === "solo_bots") {
                stateOpacity = isCorrect
                  ? "opacity-100 ring-4 ring-white scale-[1.01]"
                  : isSelected
                  ? "opacity-75 ring-2 ring-white/60"
                  : "opacity-45";
              } else {
                // In multiplayer turn mode, don't spoil the correct answer for the next player
                stateOpacity = isSelected ? "opacity-100 ring-4 ring-white" : "opacity-55";
              }
            }

            return (
              <button
                key={key}
                type="button"
                disabled={hasSubmitted}
                onClick={() => handleSelect(key)}
                className={`group relative flex items-center gap-4 px-5 py-4 min-h-[84px] sm:min-h-[104px] rounded-2xl text-left text-white shadow-lg transition-transform duration-150 active:translate-y-0.5 cursor-pointer disabled:cursor-default ${meta.bg} ${meta.hoverBg} ${meta.borderBottom} ${stateOpacity}`}
              >
                {/* Geometric Shape Icon */}
                <div className="w-12 h-12 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                  <GeometricShape option={key} className="w-7 h-7 text-white" />
                </div>

                {/* Option Text & Code */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-extrabold text-white/80">
                      {key} · {idx + 1}
                    </span>
                  </div>
                  <div className="font-display text-base sm:text-xl font-bold leading-snug break-words">
                    <FormattedQuizText text={question.options[key]} variant="option" />
                  </div>
                </div>

                {/* Reveal Icon (Solo mode) */}
                {hasSubmitted && mode === "solo_bots" && (isCorrect || isSelected) && (
                  <div className="w-10 h-10 rounded-full bg-white text-[#1E1633] flex items-center justify-center shrink-0 shadow">
                    {isCorrect ? (
                      <Check className="w-6 h-6 text-emerald-600 stroke-[3]" />
                    ) : (
                      <X className="w-6 h-6 text-rose-600 stroke-[3]" />
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
