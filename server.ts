import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ImageTask, ThinkingLevel } from "@google/genai";
import { attachLiveQuizWebSocket } from "./server/liveRooms";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

function getDecisionsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getImageBetaClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: "v1beta",
      timeout: 300_000,
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface QuestionInputPayload {
  id: string;
  question: string;
  options: Record<"A" | "B" | "C" | "D", string>;
  correctAnswer: "A" | "B" | "C" | "D";
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Sort, score & decide: Evaluate quiz questions with gemini-decision-1
  app.post("/api/quiz/evaluate", async (req, res) => {
    const decisionsAi = getDecisionsClient();
    if (!decisionsAi) {
      res.status(400).json({
        error:
          "AI tahlili uchun serverda GEMINI_API_KEY sozlanmagan. Settings > Secrets bo‘limidan kalitni tekshiring.",
      });
      return;
    }

    const questions = req.body?.questions as QuestionInputPayload[] | undefined;
    if (!Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: "Baholash uchun kamida 1 ta savol yuboring." });
      return;
    }

    const subset = questions.slice(0, 12);
    const difficultyLevels = [
      "Oson: boshlang‘ich tushuncha, darhol topish mumkin.",
      "O‘rta: amaliy bilim yoki sintaksisni bilishni talab qiladi.",
      "Qiyin: chuqurroq mantiq, istisno yoki murakkab kod tahlilini talab qiladi.",
    ];

    try {
      const evaluations = await Promise.all(
        subset.map(async (q) => {
          const payloadText = JSON.stringify({
            savol: q.question,
            variantlar: q.options,
            togri_javob: q.correctAnswer,
          });

          const result = await decisionsAi.decisions.create({
            model: "gemini-decision-1",
            input: payloadText,
            questions: {
              is_clear: {
                type: "noul",
                instructions:
                  "Is this multiple-choice quiz question clearly worded, unambiguous, and formatted with 4 distinct options and a valid answer key?",
                criteria: {
                  true_description: "Question and options are coherent, unambiguous, and ready for a live quiz.",
                  false_description: "Question is truncated, garbled from PDF parsing, missing context, or ambiguous.",
                },
              },
              topic: {
                type: "choice",
                instructions: "Which subject category best matches this quiz question?",
                criteria: {
                  html_css: "HTML tags, semantics, CSS selectors, layout, flexbox, grid, styling.",
                  javascript: "JavaScript, TypeScript, DOM, React, frontend logic, async code.",
                  programming_general: "Python, algorithms, data structures, databases, SQL, or computer science.",
                  general_knowledge: "Non-programming subjects, history, science, math, language, or general trivia.",
                },
              },
              difficulty: {
                type: "score",
                instructions: "How difficult is this question for students?",
                criteria: difficultyLevels,
              },
            },
          });

          const isClearAns = result.answers?.is_clear;
          const topicAns = result.answers?.topic;
          const diffAns = result.answers?.difficulty;

          const clearProb = isClearAns?.type === "noul" ? isClearAns.noul : null;
          const topicKey = topicAns?.type === "choice" ? topicAns.choice : "general_knowledge";
          const diffScore = diffAns?.type === "score" ? diffAns.score : 1;

          return {
            id: q.id,
            isClear: clearProb !== null ? clearProb >= 0.55 : true,
            clarityConfidence: clearProb !== null ? Math.round(clearProb * 100) : 0,
            topic: topicKey,
            difficultyIndex: Math.round(diffScore),
            difficultyScore: Number(diffScore.toFixed(2)),
          };
        })
      );

      res.json({ evaluations });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Savollarni baholashda kutilmagan xatolik yuz berdi.";
      res.status(502).json({ error: message });
    }
  });

  // Editable layered SVG generation via Nano Banana 3 (requires paid API key)
  app.post("/api/svg/generate", async (req, res) => {
    const imageBetaAi = getImageBetaClient();
    if (!imageBetaAi) {
      res.status(402).json({
        error:
          "AI SVG studiyasi uchun pullik GEMINI_API_KEY talab qilinadi. Standart shablonlardan bepul foydalanishingiz mumkin.",
      });
      return;
    }

    const promptText = String(req.body?.prompt ?? "").trim();
    if (!promptText) {
      res.status(400).json({ error: "SVG nishon tavsifini kiriting." });
      return;
    }

    try {
      const response = await imageBetaAi.models.generateContent({
        model: "gemini-nano-banana-3",
        contents: {
          parts: [
            {
              text: `Create a clean, celebratory, crisp layered vector emblem/trophy badge SVG with organized <g> layers and editable <text> elements for a quiz game winner: ${promptText}. Use vibrant royal purple, gold, and high-contrast geometric shapes.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          imageConfig: {
            task: ImageTask.SVG_LAYERING,
            aspectRatio: "1:1",
          },
        },
      });

      let svgMarkup: string | null = null;
      let previewDataUrl: string | null = null;

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? "";
          if (mime === "image/svg+xml") {
            svgMarkup = Buffer.from(part.inlineData.data, "base64").toString("utf-8");
          } else if (mime.startsWith("image/")) {
            previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
          }
        }
      }

      if (!svgMarkup) {
        res.status(502).json({
          error: "Model SVG qatlamlarini qaytarmadi. Iltimos, boshqa tavsif bilan urinib ko‘ring.",
        });
        return;
      }

      res.json({ svg: svgMarkup, previewDataUrl });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "SVG yaratishda xatolik yuz berdi.";
      const status =
        message.includes("403") || message.includes("429") || message.includes("PERMISSION_DENIED")
          ? 402
          : 502;
      res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build topilmadi.");
      }
    });
  }

  const httpServer = http.createServer(app);
  attachLiveQuizWebSocket(httpServer);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`ZakoQuiz server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
