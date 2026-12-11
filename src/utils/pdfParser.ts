import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { OptionKey, QuizQuestion } from "../types/quiz";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfTextItem {
  str: string;
  transform: number[];
}

function normalizeApostrophes(text: string): string {
  return text
    .replace(/[\u2018\u2019\u02BB\u02BC\u0060]/g, "‘")
    .replace(/\u00A0/g, " ");
}

export async function extractTextFromPdf(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const items = content.items as PdfTextItem[];

    // Group text items by Y coordinate (rounded within 3pt tolerance)
    const linesMap = new Map<number, { x: number; text: string }[]>();

    for (const item of items) {
      if (!item.str) continue;
      const x = item.transform[4] ?? 0;
      const y = item.transform[5] ?? 0;

      let matchedY: number | null = null;
      for (const existingY of linesMap.keys()) {
        if (Math.abs(existingY - y) <= 3.5) {
          matchedY = existingY;
          break;
        }
      }

      const key = matchedY !== null ? matchedY : y;
      const arr = linesMap.get(key) ?? [];
      arr.push({ x, text: item.str });
      linesMap.set(key, arr);
    }

    // Sort top-to-bottom (higher Y is higher on page in PDF coordinate space)
    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs
      .map((y) => {
        const parts = linesMap.get(y)!.sort((a, b) => a.x - b.x);
        let line = "";
        let prevXEnd = -1;
        for (const part of parts) {
          if (prevXEnd >= 0 && part.x - prevXEnd > 4 && !line.endsWith(" ") && !part.text.startsWith(" ")) {
            line += " ";
          }
          line += part.text;
          prevXEnd = part.x + part.text.length * 4;
        }
        return line.trim();
      })
      .filter((line) => line.length > 0);

    pageTexts.push(lines.join("\n"));
  }

  return pageTexts.join("\n");
}

function splitInlineOptions(line: string): string[] {
  // Splits lines like "A) foo   B) bar" into ["A) foo", "B) bar"]
  const parts = line.split(/(?=(?:^|\s)[A-Da-d][\)\.\:]\s+)/g);
  return parts.map((p) => p.trim()).filter(Boolean);
}

export function parseQuizText(rawText: string): QuizQuestion[] {
  const normalized = normalizeApostrophes(rawText);
  const rawLines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // Expand inline multiple options on the same line
  const lines: string[] = [];
  for (const line of rawLines) {
    if (/^[A-Da-d][\)\.\:]\s+/.test(line) || /\s+[B-Db-d][\)\.\:]\s+/.test(line)) {
      lines.push(...splitInlineOptions(line));
    } else {
      lines.push(line);
    }
  }

  const questions: QuizQuestion[] = [];
  let currentQuestionText: string[] = [];
  let currentNumber: number | null = null;
  let currentOptions: Partial<Record<OptionKey, string>> = {};
  let currentActiveOption: OptionKey | null = null;
  let currentCorrect: OptionKey | null = null;

  const answerLineRegex =
    /^(?:To‘g‘ri\s+javob|Tog‘ri\s+javob|Togri\s+javob|Javob|Correct\s+answer|Answer|Тўғри\s+жавоб|Жавоб)\s*[:\-–]?\s*\(?([A-Da-d])\)?\.?/i;

  const optionLineRegex = /^([A-Da-d])[\)\.\:]\s*(.+)$/;
  const numberedQuestionRegex = /^(?:Savol\s*)?(\d+)[\)\.\:\-]\s*(.+)$/i;

  const flushCurrent = () => {
    const qText = currentQuestionText.join(" ").trim();
    if (
      qText.length > 0 &&
      currentOptions.A &&
      currentOptions.B &&
      currentOptions.C &&
      currentOptions.D &&
      currentCorrect
    ) {
      questions.push({
        id: `pdf-q-${questions.length + 1}`,
        number: currentNumber ?? questions.length + 1,
        question: qText,
        options: {
          A: currentOptions.A.trim(),
          B: currentOptions.B.trim(),
          C: currentOptions.C.trim(),
          D: currentOptions.D.trim(),
        },
        correctAnswer: currentCorrect,
      });
    }
    currentQuestionText = [];
    currentNumber = null;
    currentOptions = {};
    currentActiveOption = null;
    currentCorrect = null;
  };

  for (const line of lines) {
    // 1. Check if it's the answer line
    const ansMatch = line.match(answerLineRegex);
    if (ansMatch) {
      currentCorrect = ansMatch[1].toUpperCase() as OptionKey;
      currentActiveOption = null;
      flushCurrent();
      continue;
    }

    // 2. Check if it's an option line A/B/C/D
    const optMatch = line.match(optionLineRegex);
    if (optMatch) {
      const key = optMatch[1].toUpperCase() as OptionKey;
      const val = optMatch[2].trim();
      currentOptions[key] = val;
      currentActiveOption = key;
      continue;
    }

    // 3. Check if a new numbered question started
    const numMatch = line.match(numberedQuestionRegex);
    if (numMatch) {
      if (Object.keys(currentOptions).length > 0 && currentCorrect) {
        flushCurrent();
      } else {
        // Discard any preceding title, subtitle, or section heading (e.g. "2. Kompyuter savodxonligi")
        currentQuestionText = [];
        currentOptions = {};
        currentActiveOption = null;
        currentCorrect = null;
      }
      currentNumber = parseInt(numMatch[1], 10);
      currentQuestionText.push(numMatch[2].trim());
      currentActiveOption = null;
      continue;
    }

    // 4. Continuation line: either part of an active option or part of the question text
    if (currentActiveOption && currentOptions[currentActiveOption]) {
      currentOptions[currentActiveOption] += " " + line;
    } else {
      // Ignore decorative page numbers like "1 / 5", "Sahifa 2", or "Sahifa 2 / 9"
      if (/^(?:Sahifa\s*\d+(?:\s*\/\s*\d+)?|\d+\s*\/\s*\d+)$/i.test(line)) continue;
      currentQuestionText.push(line);
    }
  }

  flushCurrent();
  return questions;
}
