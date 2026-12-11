import { useCallback, useEffect, useRef, useState } from "react";
import { SAMPLE_QUESTIONS } from "./data/sampleQuestions";
import {
  GameState,
  LobbyMode,
  OptionKey,
  Player,
  QuestionEvaluation,
  QuizQuestion,
  TimeLimitSeconds,
} from "./types/quiz";
import {
  PLAYER_AVATAR_COLORS,
  calculateKahootPoints,
  createVirtualBots,
  shuffleAllQuestionsOptions,
  simulateBotAnswer,
} from "./utils/scoring";
import { soundEngine } from "./utils/sound";
import { TitleScreen } from "./components/TitleScreen";
import { LobbyScreen } from "./components/LobbyScreen";
import { QuizPlayScreen } from "./components/QuizPlayScreen";
import { RoundSummaryScreen } from "./components/RoundSummaryScreen";
import { PodiumScreen } from "./components/PodiumScreen";
import { SvgBadgeStudioModal } from "./components/SvgBadgeStudioModal";
import { HostLiveView } from "./components/HostLiveView";
import { StudentLiveView } from "./components/StudentLiveView";

interface SimulatedBotTurn {
  botId: string;
  selected: OptionKey;
  responseTimeMs: number;
}

function getInitialPinFromUrl(): string {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return (params.get("pin") ?? "").replace(/\s+/g, "");
}

export default function App() {
  const initialUrlPin = getInitialPinFromUrl();
  const hasSavedStudentSession =
    typeof window !== "undefined" && Boolean(sessionStorage.getItem("zakoquiz_student_session"));

  const [gameState, setGameState] = useState<GameState>(
    initialUrlPin || hasSavedStudentSession ? "STUDENT_LIVE" : "TITLE_MENU"
  );
  const [joinPinPrefill, setJoinPinPrefill] = useState<string>(initialUrlPin);

  // Questions state
  const [questions, setQuestions] = useState<QuizQuestion[]>(SAMPLE_QUESTIONS);
  const [sourceLabel, setSourceLabel] = useState<string>(
    "Yosh dasturchi: HTML5, CSS3 va IT asoslari"
  );
  const [isSampleLoaded, setIsSampleLoaded] = useState<boolean>(true);

  // AI Question Review state (gemini-decision-1)
  const [isEvaluatingAI, setIsEvaluatingAI] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Sound state
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Lobby config state (default live_host so teacher gets PIN right away)
  const [mode, setMode] = useState<LobbyMode>("live_host");
  const [soloName, setSoloName] = useState<string>("Siz");
  const [botCount, setBotCount] = useState<number>(4);
  const [multiPlayers, setMultiPlayers] = useState<string[]>([
    "1-Jamoa",
    "2-Jamoa",
    "3-Jamoa",
  ]);
  const [timeLimit, setTimeLimit] = useState<TimeLimitSeconds>(20);

  // Active local match state
  const [players, setPlayers] = useState<Player[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [isPlayerReadyCurtain, setIsPlayerReadyCurtain] = useState<boolean>(false);
  const [botsAnsweredCount, setBotsAnsweredCount] = useState<number>(0);

  // SVG Studio Modal state
  const [svgStudioOpen, setSvgStudioOpen] = useState<boolean>(false);
  const [studioWinnerName, setStudioWinnerName] = useState<string>("G‘olib");
  const [studioWinnerScore, setStudioWinnerScore] = useState<number>(4850);

  const botTimersRef = useRef<number[]>([]);
  const plannedBotTurnsRef = useRef<SimulatedBotTurn[]>([]);

  const clearBotTimers = useCallback(() => {
    botTimersRef.current.forEach((id) => window.clearTimeout(id));
    botTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearBotTimers();
  }, [clearBotTimers]);

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    soundEngine.setMuted(next);
  };

  const handleLoadPdfQuestions = (parsed: QuizQuestion[], fileName: string) => {
    setQuestions(shuffleAllQuestionsOptions(parsed));
    setSourceLabel(fileName);
    setIsSampleLoaded(false);
    setAiError(null);
    setMode("live_host");
  };

  const handleStartSample = () => {
    setQuestions(shuffleAllQuestionsOptions(SAMPLE_QUESTIONS));
    setSourceLabel("Yosh dasturchi: HTML5, CSS3 va IT asoslari");
    setIsSampleLoaded(true);
    setAiError(null);
    setGameState("LOBBY");
  };

  const handleEvaluateWithAI = async () => {
    setIsEvaluatingAI(true);
    setAiError(null);
    try {
      const resp = await fetch("/api/quiz/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || "Savollarni baholashda xatolik yuz berdi.");
        return;
      }
      const evals = (data.evaluations ?? []) as QuestionEvaluation[];
      const evalMap = new Map(evals.map((e) => [e.id, e]));
      setQuestions((prev) =>
        prev.map((q) => ({
          ...q,
          aiEval: evalMap.get(q.id) ?? q.aiEval,
        }))
      );
    } catch {
      setAiError("Server bilan bog‘lanishda xatolik yuz berdi.");
    } finally {
      setIsEvaluatingAI(false);
    }
  };

  const scheduleBotsForQuestion = useCallback(
    (q: QuizQuestion, currentPlayers: Player[]) => {
      clearBotTimers();
      setBotsAnsweredCount(0);
      const bots = currentPlayers.filter((p) => p.isBot);
      const planned: SimulatedBotTurn[] = bots.map((bot) => {
        const sim = simulateBotAnswer(q, bot, timeLimit);
        return {
          botId: bot.id,
          selected: sim.selected,
          responseTimeMs: sim.responseTimeMs,
        };
      });
      plannedBotTurnsRef.current = planned;

      planned.forEach((turn) => {
        const timerId = window.setTimeout(() => {
          setBotsAnsweredCount((c) => c + 1);
        }, turn.responseTimeMs);
        botTimersRef.current.push(timerId);
      });
    },
    [clearBotTimers, timeLimit]
  );

  const buildInitialPlayers = useCallback((): Player[] => {
    if (mode === "solo_bots") {
      const human: Player = {
        id: "human-1",
        name: soloName.trim() || "Siz",
        isBot: false,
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
        avatarColor: "#46178F",
      };
      return [human, ...createVirtualBots(botCount)];
    } else {
      const cleanedNames = multiPlayers.map((n) => n.trim()).filter(Boolean);
      return cleanedNames.map((name, idx) => ({
        id: `player-${idx + 1}`,
        name,
        isBot: false,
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
        avatarColor: PLAYER_AVATAR_COLORS[idx % PLAYER_AVATAR_COLORS.length],
      }));
    }
  }, [mode, soloName, botCount, multiPlayers]);

  const handleStartGame = () => {
    const shuffledQuestions = shuffleAllQuestionsOptions(questions);
    setQuestions(shuffledQuestions);

    if (mode === "live_host") {
      setGameState("HOST_LIVE");
      return;
    }

    const initialPlayers = buildInitialPlayers();
    setPlayers(initialPlayers);
    setCurrentQuestionIndex(0);
    setActivePlayerIndex(0);

    if (mode === "solo_bots") {
      setIsPlayerReadyCurtain(false);
      setGameState("PLAYING");
      if (shuffledQuestions[0]) {
        scheduleBotsForQuestion(shuffledQuestions[0], initialPlayers);
      }
    } else {
      setIsPlayerReadyCurtain(true);
      setGameState("PLAYING");
    }
  };

  const handleSubmitAnswer = useCallback(
    (selected: OptionKey | null, remainingTimeMs: number) => {
      const currentQ = questions[currentQuestionIndex];
      if (!currentQ) return;

      const totalTimeMs = timeLimit * 1000;

      if (mode === "solo_bots") {
        clearBotTimers();
        const botMap = new Map(plannedBotTurnsRef.current.map((t) => [t.botId, t]));

        setPlayers((prev) =>
          prev.map((p) => {
            if (!p.isBot) {
              const isCorrect = selected !== null && selected === currentQ.correctAnswer;
              const breakdown = calculateKahootPoints(
                isCorrect,
                remainingTimeMs,
                totalTimeMs,
                p.streak
              );
              return {
                ...p,
                score: p.score + breakdown.points,
                streak: breakdown.newStreak,
                maxStreak: Math.max(p.maxStreak, breakdown.newStreak),
                correctCount: p.correctCount + (isCorrect ? 1 : 0),
                lastRoundPoints: breakdown.points,
                lastRoundBase: breakdown.base,
                lastRoundSpeedBonus: breakdown.speedBonus,
                lastRoundStreakBonus: breakdown.streakBonus,
                lastRoundCorrect: isCorrect,
                lastSelectedOption: selected,
                lastResponseTimeMs: Math.round(totalTimeMs - remainingTimeMs),
              };
            } else {
              const turn = botMap.get(p.id);
              const botSelected = turn ? turn.selected : null;
              const botRemMs = turn ? Math.max(0, totalTimeMs - turn.responseTimeMs) : 0;
              const isCorrect = botSelected !== null && botSelected === currentQ.correctAnswer;
              const breakdown = calculateKahootPoints(isCorrect, botRemMs, totalTimeMs, p.streak);
              return {
                ...p,
                score: p.score + breakdown.points,
                streak: breakdown.newStreak,
                maxStreak: Math.max(p.maxStreak, breakdown.newStreak),
                correctCount: p.correctCount + (isCorrect ? 1 : 0),
                lastRoundPoints: breakdown.points,
                lastRoundBase: breakdown.base,
                lastRoundSpeedBonus: breakdown.speedBonus,
                lastRoundStreakBonus: breakdown.streakBonus,
                lastRoundCorrect: isCorrect,
                lastSelectedOption: botSelected,
                lastResponseTimeMs: turn?.responseTimeMs ?? null,
              };
            }
          })
        );

        setGameState("ROUND_SUMMARY");
      } else {
        const activeId = players[activePlayerIndex]?.id;
        setPlayers((prev) =>
          prev.map((p) => {
            if (p.id !== activeId) return p;
            const isCorrect = selected !== null && selected === currentQ.correctAnswer;
            const breakdown = calculateKahootPoints(
              isCorrect,
              remainingTimeMs,
              totalTimeMs,
              p.streak
            );
            return {
              ...p,
              score: p.score + breakdown.points,
              streak: breakdown.newStreak,
              maxStreak: Math.max(p.maxStreak, breakdown.newStreak),
              correctCount: p.correctCount + (isCorrect ? 1 : 0),
              lastRoundPoints: breakdown.points,
              lastRoundBase: breakdown.base,
              lastRoundSpeedBonus: breakdown.speedBonus,
              lastRoundStreakBonus: breakdown.streakBonus,
              lastRoundCorrect: isCorrect,
              lastSelectedOption: selected,
              lastResponseTimeMs: Math.round(totalTimeMs - remainingTimeMs),
            };
          })
        );

        if (activePlayerIndex + 1 < players.length) {
          setActivePlayerIndex((idx) => idx + 1);
          setIsPlayerReadyCurtain(true);
        } else {
          setGameState("ROUND_SUMMARY");
        }
      }
    },
    [questions, currentQuestionIndex, timeLimit, mode, clearBotTimers, players, activePlayerIndex]
  );

  const handleNextQuestion = useCallback(() => {
    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex >= questions.length) {
      setGameState("PODIUM");
      return;
    }

    setCurrentQuestionIndex(nextIndex);
    setActivePlayerIndex(0);

    if (mode === "solo_bots") {
      setIsPlayerReadyCurtain(false);
      setGameState("PLAYING");
      scheduleBotsForQuestion(questions[nextIndex], players);
    } else {
      setIsPlayerReadyCurtain(true);
      setGameState("PLAYING");
    }
  }, [currentQuestionIndex, questions, mode, scheduleBotsForQuestion, players]);

  const handleReplay = () => {
    clearBotTimers();
    handleStartGame();
  };

  const handleExitToHome = () => {
    clearBotTimers();
    if (typeof window !== "undefined" && window.location.search.includes("pin=")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    setJoinPinPrefill("");
    setGameState("TITLE_MENU");
  };

  return (
    <>
      {gameState === "TITLE_MENU" && (
        <TitleScreen
          questions={questions}
          sourceLabel={sourceLabel}
          isSampleLoaded={isSampleLoaded}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onLoadPdfQuestions={handleLoadPdfQuestions}
          onStartSample={handleStartSample}
          onProceedToLobby={() => setGameState("LOBBY")}
          onEvaluateWithAI={handleEvaluateWithAI}
          isEvaluatingAI={isEvaluatingAI}
          aiError={aiError}
          onOpenSvgStudio={() => {
            setStudioWinnerName(soloName.trim() || "G‘olib");
            setStudioWinnerScore(1000);
            setSvgStudioOpen(true);
          }}
          onJoinWithPin={() => {
            setJoinPinPrefill("");
            setGameState("STUDENT_LIVE");
          }}
        />
      )}

      {gameState === "LOBBY" && (
        <LobbyScreen
          questionCount={questions.length}
          sourceLabel={sourceLabel}
          mode={mode}
          setMode={setMode}
          soloName={soloName}
          setSoloName={setSoloName}
          botCount={botCount}
          setBotCount={setBotCount}
          multiPlayers={multiPlayers}
          setMultiPlayers={setMultiPlayers}
          timeLimit={timeLimit}
          setTimeLimit={setTimeLimit}
          onBack={() => setGameState("TITLE_MENU")}
          onStartGame={handleStartGame}
        />
      )}

      {gameState === "HOST_LIVE" && (
        <HostLiveView
          questions={questions}
          timeLimit={timeLimit}
          sourceLabel={sourceLabel}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onExitToHome={handleExitToHome}
          onOpenSvgStudioForWinner={(name, score) => {
            setStudioWinnerName(name);
            setStudioWinnerScore(score);
            setSvgStudioOpen(true);
          }}
        />
      )}

      {gameState === "STUDENT_LIVE" && (
        <StudentLiveView
          initialPin={joinPinPrefill}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onExit={handleExitToHome}
          onOpenSvgStudioForWinner={(name, score) => {
            setStudioWinnerName(name);
            setStudioWinnerScore(score);
            setSvgStudioOpen(true);
          }}
        />
      )}

      {gameState === "PLAYING" && questions[currentQuestionIndex] && (
        <QuizPlayScreen
          question={questions[currentQuestionIndex]}
          questionIndex={currentQuestionIndex}
          totalQuestions={questions.length}
          timeLimit={timeLimit}
          mode={mode}
          players={players}
          activePlayerIndex={activePlayerIndex}
          isPlayerReadyCurtain={isPlayerReadyCurtain}
          onConfirmPlayerReady={() => setIsPlayerReadyCurtain(false)}
          botsAnsweredCount={botsAnsweredCount}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          onExitToHome={handleExitToHome}
          onSubmitAnswer={handleSubmitAnswer}
        />
      )}

      {gameState === "ROUND_SUMMARY" && questions[currentQuestionIndex] && (
        <RoundSummaryScreen
          question={questions[currentQuestionIndex]}
          questionIndex={currentQuestionIndex}
          totalQuestions={questions.length}
          mode={mode}
          players={players}
          onNextQuestion={handleNextQuestion}
        />
      )}

      {gameState === "PODIUM" && (
        <PodiumScreen
          players={players}
          totalQuestions={questions.length}
          onReplay={handleReplay}
          onUploadNewPdf={handleExitToHome}
          onOpenSvgStudioForWinner={(name, score) => {
            setStudioWinnerName(name);
            setStudioWinnerScore(score);
            setSvgStudioOpen(true);
          }}
        />
      )}

      <SvgBadgeStudioModal
        isOpen={svgStudioOpen}
        initialWinnerName={studioWinnerName}
        initialWinnerScore={studioWinnerScore}
        onClose={() => setSvgStudioOpen(false)}
      />
    </>
  );
}
