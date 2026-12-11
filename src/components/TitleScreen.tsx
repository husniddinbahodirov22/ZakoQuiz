import React, { useRef, useState } from "react";
import {
  FileUp,
  Play,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Layers,
  Volume2,
  VolumeX,
  FileText,
  Hash,
} from "lucide-react";
import { QuizQuestion } from "../types/quiz";
import { extractTextFromPdf, parseQuizText } from "../utils/pdfParser";
import { FormattedQuizText } from "../utils/codeFormatter";
import { ZakoQuizLockup } from "./GeometricShape";
import { soundEngine } from "../utils/sound";

interface TitleScreenProps {
  questions: QuizQuestion[];
  sourceLabel: string;
  isSampleLoaded: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onLoadPdfQuestions: (questions: QuizQuestion[], fileName: string) => void;
  onStartSample: () => void;
  onProceedToLobby: () => void;
  onEvaluateWithAI: () => Promise<void>;
  isEvaluatingAI: boolean;
  aiError: string | null;
  onOpenSvgStudio: () => void;
  onJoinWithPin: () => void;
}

const TOPIC_LABELS: Record<string, string> = {
  html_css: "HTML / CSS",
  javascript: "JavaScript / React",
  programming_general: "Dasturlash",
  general_knowledge: "Umumiy bilim",
};

const DIFFICULTY_LABELS = ["Oson", "O‘rta", "Qiyin"];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  questions,
  sourceLabel,
  isSampleLoaded,
  isMuted,
  onToggleMute,
  onLoadPdfQuestions,
  onStartSample,
  onProceedToLobby,
  onEvaluateWithAI,
  isEvaluatingAI,
  aiError,
  onOpenSvgStudio,
  onJoinWithPin,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [showPreviewList, setShowPreviewList] = useState(false);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  const handleFile = async (file: File) => {
    setParseError(null);
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setParseError("Iltimos, faqat .pdf kengaytmali fayl yuklang.");
      return;
    }

    setIsParsing(true);
    try {
      const rawText = await extractTextFromPdf(file);
      const parsed = parseQuizText(rawText);
      if (parsed.length === 0) {
        setParseError(
          "PDF fayldan savollar ajratib olinmadi. Har bir savol A), B), C), D) variantlari va 'To‘g‘ri javob: X' qatori bilan yozilganiga ishonch hosil qiling."
        );
      } else {
        soundEngine.playStart();
        onLoadPdfQuestions(parsed, file.name);
        setShowPreviewList(true);
      }
    } catch {
      setParseError("PDF faylni o‘qishda xatolik yuz berdi. Fayl shikastlanmaganini tekshiring.");
    } finally {
      setIsParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handlePasteParse = () => {
    setParseError(null);
    const parsed = parseQuizText(pastedText);
    if (parsed.length === 0) {
      setParseError(
        "Matndan savollar topilmadi. Namuna formatga qarang: 1. Savol? A) ... B) ... C) ... D) ... To‘g‘ri javob: A"
      );
      return;
    }
    soundEngine.playStart();
    onLoadPdfQuestions(parsed, "Kiritilgan matn");
    setShowPasteModal(false);
    setShowPreviewList(true);
  };

  const hasUploadedPdf = !isSampleLoaded && questions.length > 0;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#240B5C] flex flex-col">
      {/* Illustrated Key-Art Backdrop with slow camera pan & CSS fallback */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#3C108F] via-[#240B5C] to-[#140538]" />
        {!imgFailed && (
          <img
            src="/src/assets/images/quiz_arena_backdrop_1796973993355.jpg"
            alt="Viktorina arenasi foni"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-55 animate-arena-pan"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1A0745]/75 via-[#250A61]/55 to-[#16053B]/90" />
      </div>

      {/* Minimal Top HUD Controls */}
      <header className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-5 pb-3">
        <ZakoQuizLockup />
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onJoinWithPin();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white text-[#46178F] hover:bg-purple-50 text-sm font-extrabold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Hash className="w-4 h-4" />
            <span>PIN kiritish</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSvgStudio();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/12 hover:bg-white/20 text-white text-sm font-semibold border border-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Layers className="w-4 h-4 text-amber-300" />
            <span className="hidden sm:inline">Nishon studiyasi</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
            className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer shrink-0"
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Arena Hero & PDF Setup */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-6 text-left space-y-5">
            <h1
              className="font-display text-4xl sm:text-5xl font-extrabold text-white leading-[1.12] tracking-tight"
              style={{ textWrap: "balance" }}
            >
              Bilim va tezkorlik maydoniga xush kelibsiz
            </h1>
            <p className="text-base sm:text-lg text-purple-100/90 leading-relaxed max-w-xl">
              PDF fayldagi test savollarini bir zumda jonli Kahoot uslubidagi musobaqaga aylantiring
              yoki tayyor dasturlash savollari bilan kuch sinashing.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              {hasUploadedPdf ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playStart();
                    onProceedToLobby();
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[52px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Lobbi va sozlamalarga o‘tish</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playStart();
                    onStartSample();
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[52px] rounded-xl bg-[#26890C] hover:bg-[#2EA110] border-b-4 border-[#195E07] text-white font-display font-bold text-lg shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Namuna testni boshlash</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onJoinWithPin();
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[52px] rounded-xl bg-[#1368CE] hover:bg-[#1B76E3] border-b-4 border-[#0C4A96] text-white font-display font-bold text-base shadow-lg transition-transform active:translate-y-0.5 cursor-pointer whitespace-nowrap"
              >
                <Hash className="w-4 h-4" />
                <span>O‘yinga qo‘shilish (PIN)</span>
              </button>

              {hasUploadedPdf && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playStart();
                    onStartSample();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[52px] rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-base border border-white/25 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Namuna test</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-purple-200/85 pt-1">
              <span>PDF savol tahlili</span>
              <span aria-hidden="true">·</span>
              <span>Yakka (botlar) va jamoaviy rejim</span>
              <span aria-hidden="true">·</span>
              <span>Tezkorlik va seriya bonusi</span>
            </div>
          </div>

          {/* Right PDF Upload & Preview Card */}
          <div className="lg:col-span-6">
            <div className="bg-white text-[#1E1633] rounded-2xl p-6 sm:p-7 shadow-2xl">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1E1633]">
                    PDF fayldan savollar yuklash
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Masalan, <code className="font-mono-code text-purple-800">kahoot_savollari.pdf</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasteModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:text-purple-900 underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0 py-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Matndan kiritish</span>
                </button>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? "border-purple-600 bg-purple-50"
                    : "border-slate-300 hover:border-purple-500 hover:bg-purple-50/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = "";
                  }}
                />
                <div className="mx-auto w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                  <FileUp className="w-6 h-6" />
                </div>
                <p className="font-semibold text-[#1E1633] text-base">
                  {isParsing ? "PDF tahlil qilinmoqda..." : "PDF faylni shu yerga tashlang yoki tanlang"}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Savol matni, A/B/C/D variantlari va{" "}
                  <span className="font-semibold text-slate-700">To‘g‘ri javob: X</span> qatori avtomatik ajratiladi
                </p>
              </div>

              {/* Error feedback */}
              {parseError && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 p-3.5 text-sm text-red-800">
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Loaded Questions Status & Actions */}
              {questions.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="tabular-nums">
                        {questions.length} ta savol tayyor · {sourceLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPreviewList((v) => !v)}
                      className="text-xs font-semibold text-purple-700 hover:text-purple-900 underline underline-offset-2 cursor-pointer"
                    >
                      {showPreviewList ? "Ro‘yxatni yopish" : "Savollarni ko‘rish"}
                    </button>
                  </div>

                  {/* AI Sort, Score & Decide button (gemini-decision-1) */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isEvaluatingAI}
                      onClick={onEvaluateWithAI}
                      className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg bg-purple-100 hover:bg-purple-200 disabled:opacity-60 text-purple-900 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4 text-purple-700" />
                      <span>
                        {isEvaluatingAI
                          ? "AI baholamoqda..."
                          : "Savollarni AI bilan saralash va baholash"}
                      </span>
                    </button>

                    {hasUploadedPdf && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playStart();
                          onProceedToLobby();
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#46178F] hover:bg-[#5B21B6] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ml-auto"
                      >
                        <span>Davom etish</span>
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    )}
                  </div>

                  {aiError && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                      {aiError}
                    </div>
                  )}

                  {/* Collapsible Questions Preview */}
                  {showPreviewList && (
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50">
                      {questions.map((q, idx) => (
                        <div key={q.id} className="p-3 text-xs space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 leading-snug">
                              <span className="tabular-nums text-purple-700 mr-1.5">{idx + 1}.</span>
                              <FormattedQuizText text={q.question} variant="compact" />
                            </p>
                            <span className="font-mono-code font-bold text-emerald-700 shrink-0">
                              Javob: {q.correctAnswer}
                            </span>
                          </div>
                          {q.aiEval && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-0.5">
                              <span>
                                Mavzu: {TOPIC_LABELS[q.aiEval.topic] ?? q.aiEval.topic}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                Qiyinlik:{" "}
                                {DIFFICULTY_LABELS[q.aiEval.difficultyIndex] ?? "O‘rta"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={q.aiEval.isClear ? "text-emerald-700" : "text-amber-700"}>
                                {q.aiEval.isClear ? "Aniq savol" : "Tekshirish tavsiya etiladi"} (
                                {q.aiEval.clarityConfidence}%)
                              </span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Flat Control Hint Footer */}
      <footer className="relative z-10 text-center px-4 pb-4 text-xs text-purple-200/75">
        PDF yuklang yoki Namuna testni bosing · O‘yinda 1–4 yoki A–D tugmalari bilan javob bering
      </footer>

      {/* Text Paste Modal for quick testing */}
      {showPasteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Savollar matnini qo‘lda kiritish</h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="text-sm font-semibold text-slate-500 hover:text-slate-900 px-2 py-1 cursor-pointer"
              >
                Yopish
              </button>
            </div>
            <p className="text-xs text-slate-600">
              PDF ichidagi matnni ko‘chirib joylashtiring (har bir savolda A, B, C, D va{" "}
              <code className="font-mono-code">To‘g‘ri javob: X</code> bo‘lishi kerak):
            </p>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={8}
              placeholder={`1. HTML da rasm qo‘shish tegi qaysi?\nA) <link>\nB) <img>\nC) <src>\nD) <pic>\nTo‘g‘ri javob: B`}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm font-mono-code focus:outline-none focus:border-purple-600"
            />
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handlePasteParse}
                className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#46178F] hover:bg-[#5B21B6] text-white text-sm font-bold cursor-pointer"
              >
                Savollarni ajratish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
