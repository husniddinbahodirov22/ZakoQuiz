import React from "react";
import { OptionKey } from "../types/quiz";

export const OPTION_META: Record<
  OptionKey,
  {
    label: string;
    bg: string;
    hoverBg: string;
    borderBottom: string;
    ring: string;
    uzColor: string;
  }
> = {
  A: {
    label: "A",
    bg: "bg-[#E21B3C]",
    hoverBg: "hover:bg-[#EF2849]",
    borderBottom: "border-b-[6px] border-[#A70F29]",
    ring: "focus-visible:ring-white",
    uzColor: "Qizil",
  },
  B: {
    label: "B",
    bg: "bg-[#1368CE]",
    hoverBg: "hover:bg-[#1B76E3]",
    borderBottom: "border-b-[6px] border-[#0C4A96]",
    ring: "focus-visible:ring-white",
    uzColor: "Ko‘k",
  },
  C: {
    label: "C",
    bg: "bg-[#D89E00]",
    hoverBg: "hover:bg-[#E7AA00]",
    borderBottom: "border-b-[6px] border-[#9C7100]",
    ring: "focus-visible:ring-white",
    uzColor: "Sariq",
  },
  D: {
    label: "D",
    bg: "bg-[#26890C]",
    hoverBg: "hover:bg-[#2EA110]",
    borderBottom: "border-b-[6px] border-[#1A6007]",
    ring: "focus-visible:ring-white",
    uzColor: "Yashil",
  },
};

export const GeometricShape: React.FC<{
  option: OptionKey;
  className?: string;
}> = ({ option, className = "w-7 h-7" }) => {
  switch (option) {
    case "A":
      return (
        <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16 4L29 27H3L16 4Z" />
        </svg>
      );
    case "B":
      return (
        <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16 3L29 16L16 29L3 16L16 3Z" />
        </svg>
      );
    case "C":
      return (
        <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="12" />
        </svg>
      );
    case "D":
      return (
        <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
          <rect x="4.5" y="4.5" width="23" height="23" rx="2.5" />
        </svg>
      );
  }
};

export const ZakoQuizLockup: React.FC<{ className?: string }> = ({ className = "" }) => (
  <div className={`inline-flex items-center gap-3.5 select-none ${className}`}>
    <svg
      width="48"
      height="48"
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-md"
      aria-hidden="true"
    >
      <rect width="48" height="48" rx="14" fill="#FFFFFF" />
      <path d="M15 11L23 23H7L15 11Z" fill="#E21B3C" />
      <path d="M33 10L41 18L33 26L25 18L33 10Z" fill="#1368CE" />
      <circle cx="15" cy="34" r="6" fill="#D89E00" />
      <rect x="27" y="28" width="12" height="12" rx="2" fill="#26890C" />
    </svg>
    <span className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
      ZakoQuiz
    </span>
  </div>
);
