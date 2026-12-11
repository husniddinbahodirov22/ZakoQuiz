import React, { useState } from "react";
import {
  ArrowLeft,
  Bot,
  Clock,
  Play,
  Plus,
  Trash2,
  User,
  Users,
  AlertCircle,
  Radio,
} from "lucide-react";
import { LobbyMode, TimeLimitSeconds } from "../types/quiz";
import { BOT_PROFILES } from "../utils/scoring";
import { soundEngine } from "../utils/sound";
import { ZakoQuizLockup } from "./GeometricShape";

interface LobbyScreenProps {
  questionCount: number;
  sourceLabel: string;
  mode: LobbyMode;
  setMode: (m: LobbyMode) => void;
  soloName: string;
  setSoloName: (name: string) => void;
  botCount: number;
  setBotCount: (n: number) => void;
  multiPlayers: string[];
  setMultiPlayers: (names: string[]) => void;
  timeLimit: TimeLimitSeconds;
  setTimeLimit: (sec: TimeLimitSeconds) => void;
  onBack: () => void;
  onStartGame: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  questionCount,
  sourceLabel,
  mode,
  setMode,
  soloName,
  setSoloName,
  botCount,
  setBotCount,
  multiPlayers,
  setMultiPlayers,
  timeLimit,
  setTimeLimit,
  onBack,
  onStartGame,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleAddPlayer = () => {
    soundEngine.playClick();
    if (multiPlayers.length >= 10) return;
    setMultiPlayers([...multiPlayers, `Jamoa ${multiPlayers.length + 1}`]);
  };

  const handleRemovePlayer = (idx: number) => {
    soundEngine.playClick();
    if (multiPlayers.length <= 3) return;
    setMultiPlayers(multiPlayers.filter((_, i) => i !== idx));
  };

  const handleUpdatePlayer = (idx: number, val: string) => {
    const next = [...multiPlayers];
    next[idx] = val;
    setMultiPlayers(next);
  };

  const handleStart = () => {
    setValidationError(null);
    if (mode === "solo_bots") {
      if (!soloName.trim()) {
        setValidationError("Iltimos, o‘z ismingizni kiriting.");
        return;
      }
    } else if (mode === "multiplayer") {
      const cleaned = multiPlayers.map((p) => p.trim()).filter(Boolean);
      if (cleaned.length < 3) {
        setValidationError("Ko‘p o‘yinchi rejimida kamida 3 ta ishtirokchi yoki jamoa bo‘lishi shart.");
        return;
      }
    }
    soundEngine.playStart();
    onStartGame();
  };

  const totalParticipants =
    mode === "live_host"
      ? "Cheklanmagan"
      : mode === "solo_bots"
      ? `${1 + botCount} nafar`
      : `${multiPlayers.length} nafar`;

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#3B108C] via-[#2A0B68] to-[#1A0644] flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-5 sm:px-8 py-4 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Orqaga</span>
        </button>

        <ZakoQuizLockup className="scale-90" />

        <div className="hidden sm:flex items-center gap-2 text-sm text-purple-200 tabular-nums">
          <span>{questionCount} ta savol</span>
          <span aria-hidden="true">·</span>
          <span className="max-w-[180px] truncate">{sourceLabel}</span>
        </div>
      </header>

      {/* Main Lobby Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-8">
        <div className="w-full max-w-4xl bg-white text-[#1E1633] rounded-2xl shadow-2xl p-6 sm:p-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E1633]">
                O‘yin lobbisi va sozlamalar
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Ishtirokchilarni va har bir savol uchun vaqt chegarasini tanlang
              </p>
            </div>

            {/* Segmented Mode Selector */}
            <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl self-start gap-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMode("live_host");
                  setValidationError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === "live_host"
                    ? "bg-[#46178F] text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-950"
                }`}
              >
                <Radio className="w-4 h-4" />
                <span>Jonli xona (PIN)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMode("solo_bots");
                  setValidationError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === "solo_bots"
                    ? "bg-[#46178F] text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-950"
                }`}
              >
                <Bot className="w-4 h-4" />
                <span>Yakka (Botlar)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMode("multiplayer");
                  setValidationError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === "multiplayer"
                    ? "bg-[#46178F] text-white shadow-sm"
                    : "text-slate-700 hover:text-slate-950"
                }`}
              >
                <Users className="w-4 h-4" />
                <span>1 qurilmada</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-7">
            {/* Left: Players / Bots Configuration */}
            <div className="md:col-span-7 space-y-5">
              {mode === "live_host" ? (
                <div className="rounded-2xl border border-purple-200 bg-purple-50/70 p-6 space-y-4">
                  <h2 className="font-display text-xl font-extrabold text-[#46178F]">
                    O‘quvchilar bilan jonli musobaqa (PIN orqali)
                  </h2>
                  <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
                    <li>
                      <strong>1. PIN kod olinadi:</strong> Xona ochilganda o‘quvchilar uchun 6 xonali
                      unikal PIN kod va havola yaratiladi.
                    </li>
                    <li>
                      <strong>2. O‘quvchilar qo‘shiladi:</strong> Har bir o‘quvchi PIN kodni kiritib,
                      o‘z ismini (username) yozadi va sizning ekraningizda paydo bo‘ladi.
                    </li>
                    <li>
                      <strong>3. 3–2–1 sanoq bilan start:</strong> Hamma qo‘shilgach siz{" "}
                      <strong>O‘yinni boshlash</strong> tugmasini bosasiz — har bir savoldan oldin
                      3 dan 1 gacha teskari sanoq ishga tushadi.
                    </li>
                  </ul>
                </div>
              ) : mode === "solo_bots" ? (
                <div className="space-y-5">
                  <div>
                    <label
                      htmlFor="solo-name-input"
                      className="block text-sm font-bold text-slate-800 mb-2"
                    >
                      O‘yinchi ismingiz
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="solo-name-input"
                        type="text"
                        maxLength={24}
                        value={soloName}
                        onChange={(e) => setSoloName(e.target.value)}
                        placeholder="Masalan: Azizbek"
                        className="w-full pl-10 pr-4 py-3 min-h-[44px] rounded-xl border border-slate-300 text-base font-semibold text-slate-900 focus:outline-none focus:border-[#46178F]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-slate-800">
                        Virtual raqib botlar soni (3–5 ta)
                      </span>
                      <span className="text-xs font-semibold text-purple-800 tabular-nums">
                        {botCount} ta bot raqib
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 mb-3">
                      {[3, 4, 5].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setBotCount(count);
                          }}
                          className={`py-2.5 min-h-[44px] rounded-xl font-bold text-sm border transition-colors cursor-pointer tabular-nums ${
                            botCount === count
                              ? "bg-purple-100 border-[#46178F] text-[#46178F]"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {count} ta bot
                        </button>
                      ))}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                      <p className="text-xs font-semibold text-slate-500">
                        Musobaqada qatnashadigan raqib botlar:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {BOT_PROFILES.slice(0, botCount).map((bot) => (
                          <div
                            key={bot.name}
                            className="flex items-center gap-2.5 bg-white rounded-lg border border-slate-200 px-3 py-2 text-sm"
                          >
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: bot.color }}
                              aria-hidden="true"
                            />
                            <span className="font-semibold text-slate-800 truncate">{bot.name}</span>
                            <span className="text-xs text-slate-500 ml-auto shrink-0">
                              {bot.skill === "fast"
                                ? "Tezkor"
                                : bot.skill === "steady"
                                ? "Barqaror"
                                : "Oddiy"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-800">
                        Ishtirokchilar yoki jamoalar (kamida 3 ta)
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Har bir savolda o‘yinchilar navbat bilan javob berishadi
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={multiPlayers.length >= 10}
                      onClick={handleAddPlayer}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-purple-100 hover:bg-purple-200 disabled:opacity-50 text-[#46178F] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Qo‘shish</span>
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {multiPlayers.map((playerName, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-7 text-xs font-bold text-slate-500 tabular-nums text-right shrink-0">
                          {idx + 1}.
                        </span>
                        <input
                          type="text"
                          maxLength={24}
                          value={playerName}
                          onChange={(e) => handleUpdatePlayer(idx, e.target.value)}
                          placeholder={`O‘yinchi ${idx + 1}`}
                          className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#46178F]"
                        />
                        <button
                          type="button"
                          disabled={multiPlayers.length <= 3}
                          onClick={() => handleRemovePlayer(idx)}
                          aria-label="Ishtirokchini o‘chirish"
                          className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:border-red-200 disabled:opacity-35 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right: Time Limit & Match Summary */}
            <div className="md:col-span-5 flex flex-col justify-between space-y-6 bg-slate-50 border border-slate-200 rounded-2xl p-5">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <Clock className="w-4 h-4 text-[#46178F]" />
                  <span>Har bir savol uchun vaqt chegarasi</span>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {([15, 20, 30] as TimeLimitSeconds[]).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setTimeLimit(sec);
                      }}
                      className={`py-3 min-h-[48px] rounded-xl font-display font-bold text-base border transition-colors cursor-pointer tabular-nums ${
                        timeLimit === sec
                          ? "bg-[#46178F] border-[#46178F] text-white shadow-sm"
                          : "bg-white border-slate-200 text-slate-800 hover:border-purple-400"
                      }`}
                    >
                      {sec} s
                    </button>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2 text-sm text-slate-600">
                  <div className="flex justify-between">
                    <span>Savollar soni</span>
                    <span className="font-bold text-slate-900 tabular-nums">{questionCount} ta</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Ishtirokchilar</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {totalParticipants}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Maksimal ball / savol</span>
                    <span className="font-bold text-slate-900 tabular-nums">1000+ ball</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {validationError && (
                  <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{validationError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleStart}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-md transition-transform active:translate-y-0.5 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>
                    {mode === "live_host" ? "Xona ochish va PIN olish" : "O‘yinni boshlash"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
