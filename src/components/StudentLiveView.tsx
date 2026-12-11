import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Hash,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { OptionKey } from "../types/quiz";
import { RoomSnapshot, ServerWsMessage } from "../types/realtime";
import { LiveQuizSocket } from "../utils/liveSocket";
import { FormattedQuizText } from "../utils/codeFormatter";
import { GeometricShape, OPTION_META, ZakoQuizLockup } from "./GeometricShape";
import { CountdownOverlay } from "./CountdownOverlay";
import { PodiumScreen } from "./PodiumScreen";
import { soundEngine } from "../utils/sound";

interface StudentLiveViewProps {
  initialPin?: string;
  isMuted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
  onOpenSvgStudioForWinner: (winnerName: string, winnerScore: number) => void;
}

type JoinStep = "ENTER_PIN" | "ENTER_NAME" | "IN_ROOM";

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export const StudentLiveView: React.FC<StudentLiveViewProps> = ({
  initialPin = "",
  isMuted,
  onToggleMute,
  onExit,
  onOpenSvgStudioForWinner,
}) => {
  const [step, setStep] = useState<JoinStep>("ENTER_PIN");
  const [pinInput, setPinInput] = useState<string>(initialPin);
  const [verifiedPin, setVerifiedPin] = useState<string>("");
  const [questionCountHint, setQuestionCountHint] = useState<number>(0);
  const [username, setUsername] = useState<string>("");
  const [playerId, setPlayerId] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  const socketRef = useRef<LiveQuizSocket | null>(null);
  const sessionRef = useRef<{ pin: string; playerId: string } | null>(null);
  const clockOffsetRef = useRef<number>(0);
  const lastQuestionKeyRef = useRef<string>("");

  useEffect(() => {
    const saved = sessionStorage.getItem("zakoquiz_student_session");
    if (saved && !initialPin) {
      try {
        const parsed = JSON.parse(saved) as { pin: string; playerId: string; name: string };
        if (parsed.pin && parsed.playerId) {
          sessionRef.current = { pin: parsed.pin, playerId: parsed.playerId };
          setVerifiedPin(parsed.pin);
          setPlayerId(parsed.playerId);
          setUsername(parsed.name || "");
        }
      } catch {
        sessionStorage.removeItem("zakoquiz_student_session");
      }
    }

    const sock = new LiveQuizSocket(
      (msg: ServerWsMessage) => {
        if (msg.type === "pin:status") {
          setIsChecking(false);
          if (msg.valid) {
            soundEngine.playClick();
            setVerifiedPin(msg.pin);
            setQuestionCountHint(msg.questionCount ?? 0);
            setErrorMsg(null);
            setStep("ENTER_NAME");
          } else {
            setErrorMsg(msg.error || "PIN kod topilmadi.");
          }
        } else if (msg.type === "player:joined") {
          setIsChecking(false);
          soundEngine.playStart();
          setPlayerId(msg.playerId);
          setVerifiedPin(msg.pin);
          setSnapshot(msg.snapshot);
          clockOffsetRef.current = msg.snapshot.serverNow - Date.now();
          sessionRef.current = { pin: msg.pin, playerId: msg.playerId };
          sessionStorage.setItem(
            "zakoquiz_student_session",
            JSON.stringify({ pin: msg.pin, playerId: msg.playerId, name: msg.name })
          );
          setErrorMsg(null);
          setStep("IN_ROOM");
        } else if (msg.type === "room:state") {
          clockOffsetRef.current = msg.snapshot.serverNow - Date.now();
          setSnapshot(msg.snapshot);
          setStep("IN_ROOM");
        } else if (msg.type === "room:closed") {
          sessionStorage.removeItem("zakoquiz_student_session");
          sessionRef.current = null;
          setSnapshot(null);
          setStep("ENTER_PIN");
          setErrorMsg(msg.reason);
        } else if (msg.type === "error") {
          setIsChecking(false);
          setErrorMsg(msg.message);
        }
      },
      () => {
        if (sessionRef.current) {
          sock.send({
            type: "player:reconnect",
            pin: sessionRef.current.pin,
            playerId: sessionRef.current.playerId,
          });
        } else if (initialPin && initialPin.trim().length >= 4) {
          setIsChecking(true);
          sock.send({ type: "player:check_pin", pin: initialPin.trim() });
        }
      }
    );

    socketRef.current = sock;
    return () => {
      sock.close();
      socketRef.current = null;
    };
  }, [initialPin]);

  // Reset local selectedOption when moving to a new question
  useEffect(() => {
    if (!snapshot) return;
    const key = `${snapshot.currentQuestionIndex}-${snapshot.phase}`;
    if (key !== lastQuestionKeyRef.current) {
      lastQuestionKeyRef.current = key;
      if (snapshot.phase === "COUNTDOWN" || snapshot.phase === "LOBBY") {
        setSelectedOption(null);
      }
      if (snapshot.phase === "ROUND_SUMMARY") {
        const me = snapshot.players.find((p) => p.id === playerId);
        if (me?.lastRoundCorrect) {
          soundEngine.playCorrect();
        } else if (me) {
          soundEngine.playWrong();
        }
      }
    }
  }, [snapshot, playerId]);

  // Synced countdown progress bar for active question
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

  const handleCheckPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.replace(/\s+/g, "");
    if (!cleaned) {
      setErrorMsg("Iltimos, o‘qituvchi bergan PIN kodni kiriting.");
      return;
    }
    setErrorMsg(null);
    setIsChecking(true);
    socketRef.current?.send({ type: "player:check_pin", pin: cleaned });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim();
    if (!cleanName) {
      setErrorMsg("Iltimos, ismingizni (username) kiriting.");
      return;
    }
    setErrorMsg(null);
    setIsChecking(true);
    socketRef.current?.send({
      type: "player:join",
      pin: verifiedPin,
      name: cleanName,
    });
  };

  const handleAnswer = (option: OptionKey) => {
    if (!snapshot || snapshot.phase !== "QUESTION") return;
    const me = snapshot.players.find((p) => p.id === playerId);
    if (me?.hasAnsweredCurrent || selectedOption !== null) return;

    soundEngine.playClick();
    setSelectedOption(option);
    socketRef.current?.send({
      type: "player:submit_answer",
      pin: snapshot.pin,
      playerId,
      questionIndex: snapshot.currentQuestionIndex,
      option,
    });
  };

  // Keyboard shortcuts 1-4 / A-D
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!snapshot || snapshot.phase !== "QUESTION") return;
      const k = e.key.toUpperCase();
      if (k === "1" || k === "A") handleAnswer("A");
      else if (k === "2" || k === "B") handleAnswer("B");
      else if (k === "3" || k === "C") handleAnswer("C");
      else if (k === "4" || k === "D") handleAnswer("D");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleLeave = () => {
    sessionStorage.removeItem("zakoquiz_student_session");
    sessionRef.current = null;
    onExit();
  };

  // STEP 1 & 2: PIN Entry & Username Entry
  if (step === "ENTER_PIN" || step === "ENTER_NAME" || !snapshot) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2C0B6B] to-[#17053C] flex flex-col">
        <header className="flex items-center justify-between px-5 sm:px-8 py-4">
          <button
            type="button"
            onClick={handleLeave}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Bosh sahifa</span>
          </button>
          <ZakoQuizLockup className="scale-90" />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-md bg-white text-[#1E1633] rounded-2xl p-7 sm:p-8 shadow-2xl space-y-6">
            {step === "ENTER_PIN" ? (
              <form onSubmit={handleCheckPin} className="space-y-5">
                <div className="text-center space-y-1.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                    O‘yinga qo‘shilish
                  </h1>
                  <p className="text-sm text-slate-600">
                    O‘qituvchi ekranidagi 6 xonali O‘yin PIN kodini kiriting
                  </p>
                </div>

                <div className="relative">
                  <Hash className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Masalan: 482910"
                    autoFocus
                    className="w-full pl-11 pr-4 py-4 rounded-xl border-2 border-slate-300 text-center font-display text-2xl font-extrabold tracking-widest text-[#1E1633] focus:outline-none focus:border-[#46178F] tabular-nums"
                  />
                </div>

                {errorMsg && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isChecking}
                  className="w-full inline-flex items-center justify-center gap-2 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] disabled:opacity-60 border-b-4 border-[#195E07] text-white font-display font-bold text-lg cursor-pointer"
                >
                  <span>{isChecking ? "Tekshirilmoqda..." : "PIN kodni tasdiqlash"}</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleJoinRoom} className="space-y-5">
                <div className="text-center space-y-1.5">
                  <p className="text-xs font-bold text-emerald-700 tabular-nums">
                    PIN {verifiedPin} tasdiqlandi · {questionCountHint} ta savol
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                    Ismingizni kiriting
                  </h1>
                  <p className="text-sm text-slate-600">
                    Reyting jadvalida ko‘rinadigan username yozing
                  </p>
                </div>

                <div className="relative">
                  <User className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masalan: Azizbek"
                    autoFocus
                    className="w-full pl-11 pr-4 py-4 rounded-xl border-2 border-slate-300 font-display text-xl font-bold text-[#1E1633] focus:outline-none focus:border-[#46178F]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    {errorMsg}
                  </p>
                )}

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("ENTER_PIN");
                      setErrorMsg(null);
                    }}
                    className="px-4 py-4 min-h-[54px] rounded-xl border border-slate-300 text-slate-700 font-bold text-sm hover:bg-slate-100 cursor-pointer"
                  >
                    Orqaga
                  </button>
                  <button
                    type="submit"
                    disabled={isChecking}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] disabled:opacity-60 border-b-4 border-[#195E07] text-white font-display font-bold text-lg cursor-pointer"
                  >
                    <span>{isChecking ? "Qo‘shilmoqda..." : "O‘yinga qo‘shilish"}</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  // STEP 3: Waiting in Live Lobby
  const me = snapshot.players.find((p) => p.id === playerId);

  if (snapshot.phase === "LOBBY") {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2C0B6B] to-[#17053C] flex flex-col">
        <header className="flex items-center justify-between px-5 sm:px-8 py-4 border-b border-white/10">
          <ZakoQuizLockup className="scale-90 origin-left" />
          <div className="flex items-center gap-3">
            <span className="font-mono-code text-sm font-bold text-purple-100 tabular-nums">
              PIN: {snapshot.pin}
            </span>
            <button
              type="button"
              onClick={handleLeave}
              className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
            >
              Chiqish
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white text-[#1E1633] rounded-2xl p-8 shadow-2xl text-center space-y-5">
            <div
              className="mx-auto w-16 h-16 rounded-2xl flex items-center justify-center text-white font-display text-2xl font-extrabold shadow"
              style={{ backgroundColor: me?.avatarColor || "#46178F" }}
            >
              {(me?.name || username || "O").slice(0, 2).toUpperCase()}
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-700">Siz o‘yinga qo‘shildingiz!</p>
              <h2 className="font-display text-3xl font-extrabold">{me?.name || username}</h2>
              <p className="text-sm text-slate-600 pt-1">
                O‘qituvchi barcha o‘quvchilar qo‘shilgach <strong>Boshlash</strong> tugmasini bosishini kuting...
              </p>
            </div>
            <div className="pt-3 border-t border-slate-200 flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 tabular-nums">
              <Users className="w-4 h-4 text-[#46178F]" />
              <span>Xonada jami {snapshot.totalPlayers} nafar ishtirokchi</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // STEP 4: 3-2-1 Countdown before every question
  if (snapshot.phase === "COUNTDOWN") {
    return (
      <CountdownOverlay
        countdownValue={snapshot.countdownValue}
        questionIndex={snapshot.currentQuestionIndex}
        totalQuestions={snapshot.totalQuestions}
      />
    );
  }

  // STEP 5: Active Question
  if (snapshot.phase === "QUESTION" && snapshot.currentQuestion) {
    const totalMs = snapshot.timeLimit * 1000;
    const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
    const secondsLeft = Math.ceil(remainingMs / 1000);
    const isUrgent = secondsLeft <= 5;
    const lockedChoice = me?.lastSelectedOption ?? selectedOption;
    const alreadyAnswered = Boolean(me?.hasAnsweredCurrent || selectedOption !== null);

    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#341070] to-[#1D0748] flex flex-col">
        <header className="px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white/15 border border-white/20 rounded-xl px-3.5 py-2 font-display font-extrabold text-white text-sm sm:text-base tabular-nums">
              {snapshot.currentQuestionIndex + 1} / {snapshot.totalQuestions}
            </div>
            <span className="text-sm font-bold text-white truncate max-w-[140px]">
              {me?.name || username}
            </span>
            <span className="hidden sm:inline font-mono-code text-sm font-bold text-amber-300 tabular-nums">
              {me?.score ?? 0} ball
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`min-w-[60px] text-center px-3 py-1.5 rounded-xl font-display font-extrabold text-lg tabular-nums ${
                isUrgent ? "bg-[#E21B3C] text-white" : "bg-white text-[#1E1633]"
              }`}
            >
              {secondsLeft}s
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/15 text-white cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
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

        <main className="flex-1 flex flex-col justify-between max-w-5xl w-full mx-auto px-4 sm:px-8 py-5 gap-6">
          <div className="flex-1 flex items-center justify-center">
            <div className="w-full bg-white text-[#1E1633] rounded-2xl shadow-2xl p-6 sm:p-9 text-center space-y-3">
              <h2 className="font-display text-xl sm:text-3xl font-bold leading-snug">
                <FormattedQuizText text={snapshot.currentQuestion.question} variant="question" />
              </h2>
              {alreadyAnswered && (
                <p className="text-sm font-bold text-purple-700 pt-1 tabular-nums">
                  Javobingiz qabul qilindi! Boshqalar kutilmoqda ({snapshot.answeredCount} / {snapshot.totalPlayers})
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {OPTION_KEYS.map((key, idx) => {
              const meta = OPTION_META[key];
              const isSelected = lockedChoice === key;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={alreadyAnswered}
                  onClick={() => handleAnswer(key)}
                  className={`flex items-center gap-4 px-5 py-4 min-h-[84px] sm:min-h-[100px] rounded-2xl text-left text-white shadow-lg transition-transform duration-150 active:translate-y-0.5 cursor-pointer disabled:cursor-default ${meta.bg} ${meta.hoverBg} ${meta.borderBottom} ${
                    alreadyAnswered
                      ? isSelected
                        ? "opacity-100 ring-4 ring-white"
                        : "opacity-45"
                      : "opacity-100"
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                    <GeometricShape option={key} className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-extrabold text-white/80 block">
                      {key} · {idx + 1}
                    </span>
                    <div className="font-display text-base sm:text-xl font-bold leading-snug break-words">
                      <FormattedQuizText
                        text={snapshot.currentQuestion!.options[key]}
                        variant="option"
                      />
                    </div>
                  </div>
                  {isSelected && (
                    <div className="w-9 h-9 rounded-full bg-white text-[#46178F] flex items-center justify-center shrink-0">
                      <Check className="w-5 h-5 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // STEP 6: Round Summary
  if (snapshot.phase === "ROUND_SUMMARY" && snapshot.currentQuestion) {
    const sorted = [...snapshot.players].sort((a, b) => b.score - a.score);
    const myRank = sorted.findIndex((p) => p.id === playerId) + 1;
    const correctKey = snapshot.currentQuestion.correctAnswer ?? "A";
    const correctMeta = OPTION_META[correctKey];

    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#3B108C] via-[#280A64] to-[#17053C] flex flex-col px-4 sm:px-8 py-6">
        <div className="max-w-3xl w-full mx-auto flex-1 flex flex-col justify-center space-y-5">
          {me && (
            <div
              className={`rounded-2xl p-6 text-white shadow-xl border ${
                me.lastRoundCorrect
                  ? "bg-emerald-600/95 border-emerald-400/50"
                  : me.lastSelectedOption === null
                  ? "bg-amber-600/95 border-amber-400/50"
                  : "bg-rose-600/95 border-rose-400/50"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {me.lastRoundCorrect ? (
                    <CheckCircle2 className="w-10 h-10 shrink-0" />
                  ) : me.lastSelectedOption === null ? (
                    <Clock className="w-10 h-10 shrink-0" />
                  ) : (
                    <XCircle className="w-10 h-10 shrink-0" />
                  )}
                  <div>
                    <h2 className="font-display text-2xl font-extrabold">
                      {me.lastRoundCorrect
                        ? "To‘g‘ri javob!"
                        : me.lastSelectedOption === null
                        ? "Vaqt tugadi!"
                        : "Noto‘g‘ri javob"}
                    </h2>
                    <p className="text-sm text-white/90 tabular-nums">
                      {me.lastRoundCorrect
                        ? `${me.lastRoundBase} asosiy + ${me.lastRoundSpeedBonus} tezkorlik${
                            me.lastRoundStreakBonus > 0
                              ? ` + ${me.lastRoundStreakBonus} seriya`
                              : ""
                          }`
                        : "Bu savoldan 0 ball"}
                    </p>
                  </div>
                </div>
                <div className="text-left sm:text-right">
                  <div className="font-display text-3xl font-extrabold tabular-nums">
                    +{me.lastRoundPoints} ball
                  </div>
                  <div className="text-xs font-semibold text-white/90 tabular-nums">
                    Joriy o‘rningiz: {myRank}-o‘rin
                    {me.streak >= 2 && (
                      <span className="inline-flex items-center gap-1 ml-2 text-amber-200">
                        <Flame className="w-3.5 h-3.5 fill-amber-300" />
                        {me.streak}x
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white text-[#1E1633] rounded-2xl p-5 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-500">To‘g‘ri javob:</span>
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

          <div className="bg-white text-[#1E1633] rounded-2xl shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 font-display font-bold">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Jonli reyting</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {sorted.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-5 py-3 ${
                    p.id === playerId ? "bg-purple-50" : ""
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-sm font-bold text-slate-500 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="font-bold truncate">
                      {p.name}
                      {p.id === playerId ? " (Siz)" : ""}
                    </span>
                  </div>
                  <span className="font-display font-extrabold tabular-nums">{p.score}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-center text-sm text-purple-200">
            O‘qituvchi keyingi savolni boshlashini kuting...
          </p>
        </div>
      </div>
    );
  }

  // STEP 7: Podium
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
      onReplay={handleLeave}
      onUploadNewPdf={handleLeave}
      onOpenSvgStudioForWinner={onOpenSvgStudioForWinner}
    />
  );
};
