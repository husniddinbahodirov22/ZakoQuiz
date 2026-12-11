import React, { useEffect } from "react";
import confetti from "canvas-confetti";
import { Award, Crown, FileUp, Layers, RotateCcw, Trophy } from "lucide-react";
import { Player } from "../types/quiz";
import { soundEngine } from "../utils/sound";
import { ZakoQuizLockup } from "./GeometricShape";

interface PodiumScreenProps {
  players: Player[];
  totalQuestions: number;
  onReplay: () => void;
  onUploadNewPdf: () => void;
  onOpenSvgStudioForWinner: (winnerName: string, winnerScore: number) => void;
}

export const PodiumScreen: React.FC<PodiumScreenProps> = ({
  players,
  totalQuestions,
  onReplay,
  onUploadNewPdf,
  onOpenSvgStudioForWinner,
}) => {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const first = sorted[0];
  const second = sorted[1];
  const third = sorted[2];
  const rest = sorted.slice(3);

  const accuracyOf = (p: Player) =>
    totalQuestions > 0 ? Math.round((p.correctCount / totalQuestions) * 100) : 0;

  useEffect(() => {
    soundEngine.playFanfare();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const colors = ["#FFD700", "#E21B3C", "#1368CE", "#26890C", "#FFFFFF"];
    confetti({
      particleCount: 90,
      spread: 80,
      origin: { y: 0.55 },
      colors,
    });

    const t1 = setTimeout(() => {
      confetti({
        particleCount: 55,
        angle: 60,
        spread: 60,
        origin: { x: 0.1, y: 0.65 },
        colors,
      });
      confetti({
        particleCount: 55,
        angle: 120,
        spread: 60,
        origin: { x: 0.9, y: 0.65 },
        colors,
      });
    }, 350);

    return () => clearTimeout(t1);
  }, []);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2C0B6B] to-[#150436] flex flex-col px-4 sm:px-8 py-6">
      <header className="flex items-center justify-between max-w-5xl w-full mx-auto mb-6">
        <ZakoQuizLockup className="scale-90 origin-left" />
        {first && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSvgStudioForWinner(first.name, first.score);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-sm shadow-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-4 h-4" />
            <span>G‘olib uchun SVG nishon yaratish</span>
          </button>
        )}
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto flex flex-col items-center justify-center space-y-8">
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Yakuniy natijalar va g‘oliblar shohsupasi
          </h1>
          <p className="text-purple-200 text-sm sm:text-base tabular-nums">
            {totalQuestions} ta savol bo‘yicha musobaqa yakunlandi
          </p>
        </div>

        {/* Stepped 3-Place Podium */}
        <div className="w-full max-w-3xl grid grid-cols-3 items-end gap-3 sm:gap-5 pt-4">
          {/* 2nd Place (Silver) */}
          <div className="flex flex-col items-center">
            {second ? (
              <>
                <div className="text-center mb-3 px-2">
                  <div className="mx-auto w-11 h-11 rounded-full bg-slate-200 text-slate-800 flex items-center justify-center font-display font-extrabold text-lg shadow mb-2">
                    2
                  </div>
                  <p className="font-display font-bold text-white text-base sm:text-xl truncate max-w-[120px] sm:max-w-[180px]">
                    {second.name}
                  </p>
                  <p className="font-mono-code font-bold text-slate-200 text-sm sm:text-base tabular-nums">
                    {second.score} ball
                  </p>
                  <p className="text-xs text-purple-200 tabular-nums">
                    {accuracyOf(second)}% to‘g‘ri
                  </p>
                </div>
                <div className="w-full h-32 sm:h-40 rounded-t-2xl bg-gradient-to-b from-slate-200 to-slate-400 border-t-4 border-white shadow-2xl flex flex-col items-center justify-center text-slate-800">
                  <Award className="w-8 h-8 mb-1" />
                  <span className="font-display font-extrabold text-lg sm:text-xl">2-o‘rin</span>
                  <span className="text-xs font-semibold">Kumush</span>
                </div>
              </>
            ) : (
              <div className="w-full h-24" />
            )}
          </div>

          {/* 1st Place (Gold) */}
          <div className="flex flex-col items-center">
            {first && (
              <>
                <div className="text-center mb-3 px-2">
                  <div className="mx-auto w-14 h-14 rounded-full bg-amber-300 text-amber-950 flex items-center justify-center shadow-lg mb-2">
                    <Crown className="w-8 h-8 fill-amber-600 text-amber-800" />
                  </div>
                  <p className="font-display font-extrabold text-white text-lg sm:text-2xl truncate max-w-[130px] sm:max-w-[200px]">
                    {first.name}
                  </p>
                  <p className="font-mono-code font-extrabold text-amber-300 text-base sm:text-xl tabular-nums">
                    {first.score} ball
                  </p>
                  <p className="text-xs text-amber-100 font-semibold tabular-nums">
                    {accuracyOf(first)}% to‘g‘ri
                  </p>
                </div>
                <div className="w-full h-44 sm:h-56 rounded-t-2xl bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600 border-t-4 border-amber-100 shadow-2xl flex flex-col items-center justify-center text-amber-950">
                  <Trophy className="w-10 h-10 mb-1" />
                  <span className="font-display font-extrabold text-xl sm:text-2xl">1-o‘rin</span>
                  <span className="text-xs font-bold">Oltin g‘olib</span>
                </div>
              </>
            )}
          </div>

          {/* 3rd Place (Bronze) */}
          <div className="flex flex-col items-center">
            {third ? (
              <>
                <div className="text-center mb-3 px-2">
                  <div className="mx-auto w-10 h-10 rounded-full bg-amber-700 text-amber-100 flex items-center justify-center font-display font-extrabold text-base shadow mb-2">
                    3
                  </div>
                  <p className="font-display font-bold text-white text-base sm:text-xl truncate max-w-[120px] sm:max-w-[180px]">
                    {third.name}
                  </p>
                  <p className="font-mono-code font-bold text-amber-200 text-sm sm:text-base tabular-nums">
                    {third.score} ball
                  </p>
                  <p className="text-xs text-purple-200 tabular-nums">
                    {accuracyOf(third)}% to‘g‘ri
                  </p>
                </div>
                <div className="w-full h-24 sm:h-32 rounded-t-2xl bg-gradient-to-b from-[#CD7F32] to-[#8C4A19] border-t-4 border-amber-300/70 shadow-2xl flex flex-col items-center justify-center text-amber-50">
                  <Award className="w-7 h-7 mb-1" />
                  <span className="font-display font-extrabold text-base sm:text-lg">3-o‘rin</span>
                  <span className="text-xs font-semibold">Bronza</span>
                </div>
              </>
            ) : (
              <div className="w-full h-20" />
            )}
          </div>
        </div>

        {/* Remaining Participants Table */}
        {rest.length > 0 && (
          <div className="w-full max-w-3xl bg-white text-[#1E1633] rounded-2xl shadow-xl overflow-hidden">
            <div className="px-6 py-3.5 border-b border-slate-200 font-display font-bold text-base">
              Qolgan ishtirokchilar natijalari
            </div>
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 px-5 font-semibold">O‘rin</th>
                  <th className="py-2.5 px-4 font-semibold">Ishtirokchi</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Aniqlik</th>
                  <th className="py-2.5 px-5 font-semibold text-right">Umumiy ball</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {rest.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="py-3 px-5 font-bold text-slate-600">{idx + 4}-o‘rin</td>
                    <td className="py-3 px-4 font-bold text-slate-900">{p.name}</td>
                    <td className="py-3 px-4 text-right text-slate-600">{accuracyOf(p)}%</td>
                    <td className="py-3 px-5 text-right font-display font-bold text-[#1E1633]">
                      {p.score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-2 pb-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playStart();
              onReplay();
            }}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[54px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-lg transition-transform active:translate-y-0.5 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Qayta o‘ynash</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onUploadNewPdf();
            }}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-4 min-h-[54px] rounded-xl bg-white hover:bg-purple-50 border-b-4 border-purple-200 text-[#46178F] font-display font-bold text-lg shadow-lg transition-transform active:translate-y-0.5 cursor-pointer"
          >
            <FileUp className="w-5 h-5" />
            <span>Yangi PDF yuklash</span>
          </button>
        </div>
      </main>
    </div>
  );
};
