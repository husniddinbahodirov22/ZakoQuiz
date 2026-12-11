import React, { useEffect } from "react";
import { soundEngine } from "../utils/sound";

interface CountdownOverlayProps {
  countdownValue: number;
  questionIndex: number;
  totalQuestions: number;
}

export const CountdownOverlay: React.FC<CountdownOverlayProps> = ({
  countdownValue,
  questionIndex,
  totalQuestions,
}) => {
  useEffect(() => {
    if (countdownValue > 0) {
      soundEngine.playTick(countdownValue === 1);
    }
  }, [countdownValue]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#46178F] via-[#2F0D6E] to-[#1A0544] flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="space-y-6 max-w-lg w-full">
        <p className="font-display text-lg sm:text-xl font-bold text-purple-200 tabular-nums">
          {questionIndex + 1}-savol tayyorlanmoqda · {questionIndex + 1} / {totalQuestions}
        </p>

        <div className="mx-auto w-36 h-36 sm:w-44 sm:h-44 rounded-3xl bg-white text-[#46178F] shadow-2xl flex items-center justify-center transform transition-transform duration-200">
          <span className="font-display text-7xl sm:text-8xl font-extrabold tabular-nums">
            {countdownValue}
          </span>
        </div>

        <p className="font-display text-xl sm:text-2xl font-bold text-white">
          Diqqat qiling!
        </p>
      </div>
    </div>
  );
};
