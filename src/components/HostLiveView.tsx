import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Link as LinkIcon,
  LogOut,
  Play,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { OptionKey, QuizQuestion, TimeLimitSeconds } from "../types/quiz";
import { RoomSnapshot, ServerWsMessage } from "../types/realtime";
import { LiveQuizSocket } from "../utils/liveSocket";
import { FormattedQuizText } from "../utils/codeFormatter";
import { GeometricShape, OPTION_META, ZakoQuizLockup } from "./GeometricShape";
import { CountdownOverlay } from "./CountdownOverlay";
import { PodiumScreen } from "./PodiumScreen";
import { soundEngine } from "../utils/sound";

interface HostLiveViewProps {
  questions: QuizQuestion[];
  timeLimit: TimeLimitSeconds;
  sourceLabel: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onExitToHome: () => void;
  onOpenSvgStudioForWinner: (winnerName: string, winnerScore: number) => void;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export const HostLiveView: React.FC<HostLiveViewProps> = ({
  questions,
  timeLimit,
  sourceLabel,
  isMuted,
  onToggleMute,
  onExitToHome,
  onOpenSvgStudioForWinner,
}) => {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<"pin" | "link" | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(timeLimit * 1000);

  const socketRef = useRef<LiveQuizSocket | null>(null);
  const hostSessionRef = useRef<{ pin: string; hostToken: string } | null>(null);
  const clockOffsetRef = useRef<number>(0);

  useEffect(() => {
    const sock = new LiveQuizSocket(
      (msg: ServerWsMessage) => {
        if (msg.type === "room:created") {
          hostSessionRef.current = { pin: msg.pin, hostToken: msg.hostToken };
          clockOffsetRef.current = msg.snapshot.serverNow - Date.now();
          setSnapshot(msg.snapshot);
          setErrorMsg(null);
        } else if (msg.type === "room:state") {
          clockOffsetRef.current = msg.snapshot.serverNow - Date.now();
          setSnapshot(msg.snapshot);
          setErrorMsg(null);
        } else if (msg.type === "error") {
          setErrorMsg(msg.message);
        }
      },
      () => {
        if (hostSessionRef.current) {
          sock.send({
            type: "host:reconnect",
            pin: hostSessionRef.current.pin,
            hostToken: hostSessionRef.current.hostToken,
          });
        } else {
          sock.send({
            type: "host:create_room",
            questions,
            timeLimit,
            sourceLabel,
          });
        }
      }
    );

    socketRef.current = sock;
    return () => {
      sock.close();
      socketRef.current = null;
    };
  }, [questions, timeLimit, sourceLabel]);

  // Synced timer bar when QUESTION is active
  useEffect(() => {
    if (!snapshot || snapshot.phase !== "QUESTION" || !snapshot.questionEndsAt) return;
    const endsAt = snapshot.questionEndsAt;

    let raf = 0;
    const update = () => {
      const serverEstimatedNow = Date.now() + clockOffsetRef.current;
      const rem = Math.max(0, endsAt - serverEstimatedNow);
      setRemainingMs(rem);
      if (rem > 0) {
        raf = requestAnimationFrame(update);
      }
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [snapshot]);

  const handleCopy = async (type: "pin" | "link") => {
    if (!snapshot) return;
    const text =
      type === "pin"
        ? snapshot.pin
        : `${window.location.origin}/?pin=${snapshot.pin}`;
    try {
      await navigator.clipboard.writeText(text);
      soundEngine.playClick();
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const handleExit = () => {
    if (snapshot) {
      socketRef.current?.send({ type: "host:close_room", pin: snapshot.pin });
    }
    onExitToHome();
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2C0B6B] to-[#17053C] flex flex-col items-center justify-center p-6 text-white">
        <ZakoQuizLockup className="mb-6" />
        <p className="font-display text-xl font-bold">
          {errorMsg || "Jonli o‘yin xonasi yaratilmoqda..."}
        </p>
      </div>
    );
  }

  // PHASE 1: HOST LIVE LOBBY (Shows PIN + Joining Students)
  if (snapshot.phase === "LOBBY") {
    const shareUrl = `${window.location.origin}/?pin=${snapshot.pin}`;
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2C0B6B] to-[#17053C] flex flex-col">
        <header className="flex items-center justify-between px-5 sm:px-8 py-4 border-b border-white/10">
          <ZakoQuizLockup className="scale-90 origin-left" />
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/15 hover:bg-red-500/80 text-white text-sm font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Xonani yopish</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-7 flex flex-col gap-6">
          {/* PIN Banner */}
          <div className="bg-white text-[#1E1633] rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <p className="text-sm font-bold text-purple-700">
                O‘quvchilar qo‘shilishi uchun O‘yin PIN kodi:
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="font-display text-5xl sm:text-6xl font-extrabold tracking-widest text-[#46178F] tabular-nums select-all">
                  {snapshot.pin.slice(0, 3)} {snapshot.pin.slice(3)}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy("pin")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-purple-100 hover:bg-purple-200 text-[#46178F] text-xs font-bold cursor-pointer"
                  >
                    {copiedType === "pin" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedType === "pin" ? "PIN nusxalandi" : "PIN nusxalash"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy("link")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    {copiedType === "link" ? <Check className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
                    <span>{copiedType === "link" ? "Havola nusxalandi" : "Havolani nusxalash"}</span>
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500 break-all">
                O‘quvchilar bosh sahifada <strong>O‘yinga qo‘shilish</strong> tugmasini bosib PINni
                yoki <code className="font-mono-code text-purple-800">{shareUrl}</code> manzilini ochishadi
              </p>
            </div>

            <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
              <button
                type="button"
                disabled={snapshot.players.length === 0}
                onClick={() => {
                  soundEngine.playStart();
                  socketRef.current?.send({ type: "host:start_game", pin: snapshot.pin });
                }}
                className="inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[56px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] disabled:opacity-45 disabled:cursor-not-allowed border-b-4 border-[#195E07] text-white font-display font-bold text-xl shadow-lg cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>O‘yinni boshlash</span>
              </button>
              <span className="text-xs text-slate-500 text-center sm:text-right tabular-nums">
                {snapshot.totalQuestions} ta savol · {snapshot.timeLimit} soniya
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-500/20 border border-red-300/40 px-4 py-3 text-sm text-white">
              {errorMsg}
            </div>
          )}

          {/* Live Joined Students Grid */}
          <div className="flex-1 bg-white/10 border border-white/20 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-white font-display text-xl font-bold tabular-nums">
                <Users className="w-6 h-6 text-amber-300" />
                <span>Qo‘shilgan o‘quvchilar ({snapshot.players.length})</span>
              </div>
              <span className="text-xs font-semibold text-purple-200">
                Yangi o‘quvchilar jonli ravishda paydo bo‘ladi
              </span>
            </div>

            {snapshot.players.length === 0 ? (
              <div className="py-12 text-center text-purple-100/80 space-y-2">
                <p className="font-display text-lg font-bold">
                  O‘quvchilar qo‘shilishi kutilmoqda...
                </p>
                <p className="text-sm">
                  O‘quvchilar yuqoridagi <strong>{snapshot.pin}</strong> PIN kodini kiritib o‘z
                  ismlarini (username) yozishganda bu yerda ko‘rinadi.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {snapshot.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 bg-white text-[#1E1633] rounded-xl px-4 py-3 shadow-md"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                        style={{ backgroundColor: p.avatarColor }}
                      />
                      <span className="font-display font-bold truncate">{p.name}</span>
                    </div>
                    <button
                      type="button"
                      title="O‘quvchini chiqarish"
                      onClick={() =>
                        socketRef.current?.send({
                          type: "host:kick_player",
                          pin: snapshot.pin,
                          playerId: p.id,
                        })
                      }
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // PHASE 2: 3-2-1 COUNTDOWN
  if (snapshot.phase === "COUNTDOWN") {
    return (
      <CountdownOverlay
        countdownValue={snapshot.countdownValue}
        questionIndex={snapshot.currentQuestionIndex}
        totalQuestions={snapshot.totalQuestions}
      />
    );
  }

  // PHASE 3: LIVE QUESTION (Host Screen)
  if (snapshot.phase === "QUESTION" && snapshot.currentQuestion) {
    const totalMs = snapshot.timeLimit * 1000;
    const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
    const secondsLeft = Math.ceil(remainingMs / 1000);
    const isUrgent = secondsLeft <= 5;

    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#341070] to-[#1D0748] flex flex-col">
        <header className="px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white/15 border border-white/20 rounded-xl px-4 py-2 font-display font-extrabold text-white text-base tabular-nums">
              {snapshot.currentQuestionIndex + 1} / {snapshot.totalQuestions}
            </div>
            <span className="font-mono-code text-sm font-bold text-purple-100 tabular-nums">
              PIN: {snapshot.pin}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-sm font-bold text-purple-100 tabular-nums">
              Javob berganlar: {snapshot.answeredCount} / {snapshot.totalPlayers}
            </div>
            <div
              className={`min-w-[64px] text-center px-3.5 py-2 rounded-xl font-display font-extrabold text-lg tabular-nums ${
                isUrgent ? "bg-[#E21B3C] text-white" : "bg-white text-[#1E1633]"
              }`}
            >
              {secondsLeft}s
            </div>
            <button
              type="button"
              onClick={handleExit}
              aria-label="Xonani yopish"
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/15 hover:bg-red-500/80 text-white cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="px-4 sm:px-8">
          <div className="w-full h-3 bg-black/30 rounded-full overflow-hidden">
            <div
              className={`h-full w-full origin-left rounded-full ${
                isUrgent ? "bg-[#E21B3C]" : ratio < 0.5 ? "bg-amber-400" : "bg-emerald-400"
              }`}
              style={{ transform: `scaleX(${ratio})` }}
            />
          </div>
        </div>

        <main className="flex-1 flex flex-col justify-between max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 gap-6">
          <div className="flex-1 flex items-center justify-center">
            <div className="w-full bg-white text-[#1E1633] rounded-2xl shadow-2xl p-6 sm:p-10 text-center">
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                <FormattedQuizText text={snapshot.currentQuestion.question} variant="question" />
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {OPTION_KEYS.map((key) => {
              const meta = OPTION_META[key];
              return (
                <div
                  key={key}
                  className={`flex items-center gap-4 px-5 py-4 min-h-[84px] rounded-2xl text-white shadow-lg ${meta.bg} ${meta.borderBottom}`}
                >
                  <div className="w-12 h-12 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                    <GeometricShape option={key} className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1 font-display text-lg sm:text-xl font-bold">
                    <FormattedQuizText
                      text={snapshot.currentQuestion!.options[key]}
                      variant="option"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // PHASE 4: ROUND SUMMARY (Host Controls Next Question)
  if (snapshot.phase === "ROUND_SUMMARY" && snapshot.currentQuestion) {
    const isLast = snapshot.currentQuestionIndex + 1 >= snapshot.totalQuestions;
    const sorted = [...snapshot.players].sort((a, b) => b.score - a.score);
    const correctKey = snapshot.currentQuestion.correctAnswer ?? "A";
    const correctMeta = OPTION_META[correctKey];

    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#3B108C] via-[#280A64] to-[#17053C] flex flex-col px-4 sm:px-8 py-6">
        <div className="max-w-4xl w-full mx-auto flex-1 flex flex-col justify-center space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
            <div>
              <p className="text-sm font-semibold text-purple-200 tabular-nums">
                {snapshot.currentQuestionIndex + 1} / {snapshot.totalQuestions} · Savol natijalari
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                Variantlar bo‘yicha statistika va reyting
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                socketRef.current?.send({ type: "host:next_question", pin: snapshot.pin });
              }}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-xl cursor-pointer whitespace-nowrap"
            >
              <span>{isLast ? "Yakuniy natijalar" : "Keyingi savol (3s sanoq)"}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          {/* Option Distribution Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {OPTION_KEYS.map((key) => {
              const meta = OPTION_META[key];
              const isCorrect = key === correctKey;
              return (
                <div
                  key={key}
                  className={`rounded-2xl p-4 text-white shadow-lg flex items-center justify-between ${meta.bg} ${
                    isCorrect ? "ring-4 ring-white" : "opacity-75"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <GeometricShape option={key} className="w-6 h-6" />
                    <span className="font-display font-bold text-lg">{key}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-display text-2xl font-extrabold tabular-nums">
                    {snapshot.optionCounts[key]}
                    {isCorrect && <Check className="w-5 h-5 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white text-[#1E1633] rounded-2xl p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-500">To‘g‘ri javob varianti:</span>
            <div className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl text-white font-bold ${correctMeta.bg}`}>
              <GeometricShape option={correctKey} className="w-5 h-5" />
              <span>
                {correctKey}:{" "}
                <FormattedQuizText
                  text={snapshot.currentQuestion.options[correctKey]}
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
                {sorted.length} nafar o‘quvchi
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {sorted.map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between px-6 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center font-display font-bold text-sm tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-bold truncate">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="text-xs font-bold text-emerald-600">
                      +{p.lastRoundPoints}
                    </span>
                    <span className="font-display font-extrabold text-lg">{p.score}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 5: PODIUM
  const podiumPlayers = snapshot.players.map((p) => ({
    ...p,
    isBot: false,
    maxStreak: p.streak,
    lastResponseTimeMs: null,
  }));

  return (
    <PodiumScreen
      players={podiumPlayers}
      totalQuestions={snapshot.totalQuestions}
      onReplay={() => {
        socketRef.current?.send({ type: "host:replay", pin: snapshot.pin });
      }}
      onUploadNewPdf={handleExit}
      onOpenSvgStudioForWinner={onOpenSvgStudioForWinner}
    />
  );
};
