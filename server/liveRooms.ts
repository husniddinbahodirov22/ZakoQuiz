import crypto from "crypto";
import { Server as HttpServer } from "http";
import { WebSocket, WebSocketServer } from "ws";
import { OptionKey, QuizQuestion, TimeLimitSeconds } from "../src/types/quiz";
import {
  ClientWsMessage,
  RoomPhase,
  RoomPlayerPublic,
  RoomSnapshot,
  ServerWsMessage,
} from "../src/types/realtime";

const AVATAR_COLORS = [
  "#E21B3C",
  "#1368CE",
  "#D89E00",
  "#26890C",
  "#864CBF",
  "#0D9488",
  "#DB2777",
  "#EA580C",
];

interface InternalPlayer extends RoomPlayerPublic {
  ws: WebSocket | null;
  answeredQuestionIndex: number | null;
}

interface LiveRoom {
  pin: string;
  hostToken: string;
  hostWs: WebSocket | null;
  sourceLabel: string;
  questions: QuizQuestion[];
  timeLimit: TimeLimitSeconds;
  phase: RoomPhase;
  countdownValue: number;
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  questionEndsAt: number | null;
  players: Map<string, InternalPlayer>;
  countdownTimer: NodeJS.Timeout | null;
  questionTimer: NodeJS.Timeout | null;
  lastActivityAt: number;
}

interface SocketMeta {
  role: "host" | "player" | null;
  pin: string | null;
  playerId: string | null;
}

export function attachLiveQuizWebSocket(httpServer: HttpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });
  const rooms = new Map<string, LiveRoom>();
  const socketMeta = new WeakMap<WebSocket, SocketMeta>();

  const send = (ws: WebSocket | null, payload: ServerWsMessage) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  };

  const generateUniquePin = (): string => {
    for (let i = 0; i < 50; i++) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000));
      if (!rooms.has(candidate)) return candidate;
    }
    return String(Date.now()).slice(-6);
  };

  const clearRoomTimers = (room: LiveRoom) => {
    if (room.countdownTimer) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
    }
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }
  };

  const buildSnapshot = (room: LiveRoom, includeCorrectAnswer: boolean): RoomSnapshot => {
    const q = room.questions[room.currentQuestionIndex] ?? null;
    const optionCounts: Record<OptionKey, number> = { A: 0, B: 0, C: 0, D: 0 };
    let answeredCount = 0;

    const playersList: RoomPlayerPublic[] = Array.from(room.players.values()).map((p) => {
      if (p.hasAnsweredCurrent && p.lastSelectedOption) {
        answeredCount += 1;
        optionCounts[p.lastSelectedOption] += 1;
      }
      return {
        id: p.id,
        name: p.name,
        avatarColor: p.avatarColor,
        connected: p.connected,
        score: p.score,
        streak: p.streak,
        correctCount: p.correctCount,
        hasAnsweredCurrent: p.hasAnsweredCurrent,
        lastRoundPoints: p.lastRoundPoints,
        lastRoundBase: p.lastRoundBase,
        lastRoundSpeedBonus: p.lastRoundSpeedBonus,
        lastRoundStreakBonus: p.lastRoundStreakBonus,
        lastRoundCorrect: p.lastRoundCorrect,
        lastSelectedOption: p.lastSelectedOption,
      };
    });

    return {
      pin: room.pin,
      sourceLabel: room.sourceLabel,
      phase: room.phase,
      timeLimit: room.timeLimit,
      countdownValue: room.countdownValue,
      currentQuestionIndex: room.currentQuestionIndex,
      totalQuestions: room.questions.length,
      questionStartedAt: room.questionStartedAt,
      questionEndsAt: room.questionEndsAt,
      serverNow: Date.now(),
      currentQuestion: q
        ? {
            id: q.id,
            number: q.number,
            question: q.question,
            options: q.options,
            ...(includeCorrectAnswer ? { correctAnswer: q.correctAnswer } : {}),
          }
        : null,
      answeredCount,
      totalPlayers: playersList.length,
      optionCounts,
      players: playersList,
    };
  };

  const broadcastState = (room: LiveRoom) => {
    const revealAnswer = room.phase === "ROUND_SUMMARY" || room.phase === "PODIUM";
    const hostSnapshot = buildSnapshot(room, true);
    const studentSnapshot = buildSnapshot(room, revealAnswer);

    send(room.hostWs, { type: "room:state", snapshot: hostSnapshot });
    for (const player of room.players.values()) {
      send(player.ws, { type: "room:state", snapshot: studentSnapshot });
    }
  };

  const finishQuestionRound = (room: LiveRoom) => {
    if (room.phase !== "QUESTION") return;
    clearRoomTimers(room);

    // Players who did not answer lose their streak and get 0 points for this round
    for (const p of room.players.values()) {
      if (!p.hasAnsweredCurrent) {
        p.streak = 0;
        p.lastRoundPoints = 0;
        p.lastRoundBase = 0;
        p.lastRoundSpeedBonus = 0;
        p.lastRoundStreakBonus = 0;
        p.lastRoundCorrect = false;
        p.lastSelectedOption = null;
      }
    }

    room.phase = "ROUND_SUMMARY";
    room.lastActivityAt = Date.now();
    broadcastState(room);
  };

  const startCountdownForQuestion = (room: LiveRoom) => {
    clearRoomTimers(room);

    for (const p of room.players.values()) {
      p.hasAnsweredCurrent = false;
      p.answeredQuestionIndex = null;
      p.lastRoundPoints = 0;
      p.lastRoundBase = 0;
      p.lastRoundSpeedBonus = 0;
      p.lastRoundStreakBonus = 0;
      p.lastRoundCorrect = null;
      p.lastSelectedOption = null;
    }

    room.phase = "COUNTDOWN";
    room.countdownValue = 3;
    room.questionStartedAt = null;
    room.questionEndsAt = null;
    room.lastActivityAt = Date.now();
    broadcastState(room);

    room.countdownTimer = setInterval(() => {
      if (!rooms.has(room.pin)) {
        clearRoomTimers(room);
        return;
      }

      if (room.countdownValue > 1) {
        room.countdownValue -= 1;
        broadcastState(room);
      } else {
        clearRoomTimers(room);
        const now = Date.now();
        const totalMs = room.timeLimit * 1000;
        room.phase = "QUESTION";
        room.countdownValue = 0;
        room.questionStartedAt = now;
        room.questionEndsAt = now + totalMs;
        room.lastActivityAt = now;
        broadcastState(room);

        room.questionTimer = setTimeout(() => {
          finishQuestionRound(room);
        }, totalMs + 150);
      }
    }, 1000);
  };

  // Cleanup stale rooms every 5 minutes (rooms inactive > 3 hours)
  setInterval(() => {
    const cutoff = Date.now() - 3 * 60 * 60 * 1000;
    for (const [pin, room] of rooms.entries()) {
      if (room.lastActivityAt < cutoff) {
        clearRoomTimers(room);
        rooms.delete(pin);
      }
    }
  }, 5 * 60 * 1000);

  wss.on("connection", (ws) => {
    socketMeta.set(ws, { role: null, pin: null, playerId: null });

    ws.on("message", (raw) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientWsMessage;
      } catch {
        send(ws, { type: "error", message: "Noto‘g‘ri xabar formati." });
        return;
      }

      if (!msg || typeof msg.type !== "string") return;

      switch (msg.type) {
        case "host:create_room": {
          if (!Array.isArray(msg.questions) || msg.questions.length === 0) {
            send(ws, { type: "error", message: "Xona ochish uchun kamida 1 ta savol kerak." });
            return;
          }
          const validTime: TimeLimitSeconds =
            msg.timeLimit === 15 || msg.timeLimit === 30 ? msg.timeLimit : 20;
          const pin = generateUniquePin();
          const hostToken = crypto.randomBytes(16).toString("hex");

          const room: LiveRoom = {
            pin,
            hostToken,
            hostWs: ws,
            sourceLabel: String(msg.sourceLabel || "Viktorina").slice(0, 80),
            questions: msg.questions.slice(0, 200),
            timeLimit: validTime,
            phase: "LOBBY",
            countdownValue: 3,
            currentQuestionIndex: 0,
            questionStartedAt: null,
            questionEndsAt: null,
            players: new Map(),
            countdownTimer: null,
            questionTimer: null,
            lastActivityAt: Date.now(),
          };

          rooms.set(pin, room);
          socketMeta.set(ws, { role: "host", pin, playerId: null });
          send(ws, {
            type: "room:created",
            pin,
            hostToken,
            snapshot: buildSnapshot(room, true),
          });
          break;
        }

        case "host:reconnect": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostToken !== msg.hostToken) {
            send(ws, { type: "error", message: "Xona sessiyasi topilmadi." });
            return;
          }
          room.hostWs = ws;
          room.lastActivityAt = Date.now();
          socketMeta.set(ws, { role: "host", pin, playerId: null });
          send(ws, { type: "room:state", snapshot: buildSnapshot(room, true) });
          break;
        }

        case "host:start_game": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostWs !== ws) return;
          if (room.players.size === 0) {
            send(ws, {
              type: "error",
              message: "O‘yinni boshlash uchun kamida 1 nafar o‘quvchi PIN orqali qo‘shilishi kerak.",
            });
            return;
          }
          room.currentQuestionIndex = 0;
          startCountdownForQuestion(room);
          break;
        }

        case "host:next_question": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostWs !== ws) return;
          if (room.phase !== "ROUND_SUMMARY") return;

          if (room.currentQuestionIndex + 1 >= room.questions.length) {
            clearRoomTimers(room);
            room.phase = "PODIUM";
            room.lastActivityAt = Date.now();
            broadcastState(room);
          } else {
            room.currentQuestionIndex += 1;
            startCountdownForQuestion(room);
          }
          break;
        }

        case "host:kick_player": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostWs !== ws || room.phase !== "LOBBY") return;
          const target = room.players.get(msg.playerId);
          if (!target) return;
          send(target.ws, {
            type: "room:closed",
            reason: "O‘qituvchi sizni xonadan chiqarib yubordi.",
          });
          room.players.delete(msg.playerId);
          broadcastState(room);
          break;
        }

        case "host:replay": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostWs !== ws) return;
          clearRoomTimers(room);
          room.questions = room.questions.map((q) => {
            const keys: OptionKey[] = ["A", "B", "C", "D"];
            const entries = keys.map((k) => ({
              text: q.options[k],
              isCorrect: k === q.correctAnswer,
            }));
            for (let i = entries.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [entries[i], entries[j]] = [entries[j], entries[i]];
            }
            const correctIdx = entries.findIndex((e) => e.isCorrect);
            return {
              ...q,
              options: {
                A: entries[0].text,
                B: entries[1].text,
                C: entries[2].text,
                D: entries[3].text,
              },
              correctAnswer: keys[correctIdx >= 0 ? correctIdx : 0],
            };
          });
          room.phase = "LOBBY";
          room.currentQuestionIndex = 0;
          room.countdownValue = 3;
          room.questionStartedAt = null;
          room.questionEndsAt = null;
          for (const p of room.players.values()) {
            p.score = 0;
            p.streak = 0;
            p.correctCount = 0;
            p.hasAnsweredCurrent = false;
            p.answeredQuestionIndex = null;
            p.lastRoundPoints = 0;
            p.lastRoundBase = 0;
            p.lastRoundSpeedBonus = 0;
            p.lastRoundStreakBonus = 0;
            p.lastRoundCorrect = null;
            p.lastSelectedOption = null;
          }
          room.lastActivityAt = Date.now();
          broadcastState(room);
          break;
        }

        case "host:close_room": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.hostWs !== ws) return;
          clearRoomTimers(room);
          for (const p of room.players.values()) {
            send(p.ws, { type: "room:closed", reason: "O‘qituvchi xonani yopdi." });
          }
          rooms.delete(pin);
          break;
        }

        case "player:check_pin": {
          const pin = String(msg.pin || "").replace(/\s+/g, "");
          const room = rooms.get(pin);
          if (!room) {
            send(ws, {
              type: "pin:status",
              valid: false,
              pin,
              error: "Bunday PIN kodli faol o‘yin topilmadi. PIN kodni tekshiring.",
            });
            return;
          }
          if (room.phase === "PODIUM") {
            send(ws, {
              type: "pin:status",
              valid: false,
              pin,
              error: "Bu o‘yin allaqachon yakunlangan.",
            });
            return;
          }
          send(ws, {
            type: "pin:status",
            valid: true,
            pin,
            questionCount: room.questions.length,
            phase: room.phase,
          });
          break;
        }

        case "player:join": {
          const pin = String(msg.pin || "").replace(/\s+/g, "");
          const cleanName = String(msg.name || "").trim().slice(0, 24);
          const room = rooms.get(pin);

          if (!room) {
            send(ws, { type: "error", message: "Bunday PIN kodli o‘yin topilmadi." });
            return;
          }
          if (!cleanName) {
            send(ws, { type: "error", message: "Iltimos, ismingizni (username) kiriting." });
            return;
          }

          const duplicate = Array.from(room.players.values()).find(
            (p) => p.name.toLowerCase() === cleanName.toLowerCase()
          );
          if (duplicate) {
            send(ws, {
              type: "error",
              message: "Bu ism allaqachon o‘yinda bor. Boshqa username kiriting.",
            });
            return;
          }

          const playerId = crypto.randomUUID();
          const color = AVATAR_COLORS[room.players.size % AVATAR_COLORS.length];

          const newPlayer: InternalPlayer = {
            id: playerId,
            name: cleanName,
            avatarColor: color,
            connected: true,
            score: 0,
            streak: 0,
            correctCount: 0,
            hasAnsweredCurrent: false,
            answeredQuestionIndex: null,
            lastRoundPoints: 0,
            lastRoundBase: 0,
            lastRoundSpeedBonus: 0,
            lastRoundStreakBonus: 0,
            lastRoundCorrect: null,
            lastSelectedOption: null,
            ws,
          };

          room.players.set(playerId, newPlayer);
          room.lastActivityAt = Date.now();
          socketMeta.set(ws, { role: "player", pin, playerId });

          const reveal = room.phase === "ROUND_SUMMARY" || room.phase === "PODIUM";
          send(ws, {
            type: "player:joined",
            pin,
            playerId,
            name: cleanName,
            snapshot: buildSnapshot(room, reveal),
          });
          broadcastState(room);
          break;
        }

        case "player:reconnect": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room) {
            send(ws, { type: "room:closed", reason: "O‘yin xonasi yakunlangan." });
            return;
          }
          const player = room.players.get(msg.playerId);
          if (!player) {
            send(ws, { type: "room:closed", reason: "O‘yinchi sessiyasi topilmadi." });
            return;
          }
          player.ws = ws;
          player.connected = true;
          room.lastActivityAt = Date.now();
          socketMeta.set(ws, { role: "player", pin, playerId: player.id });
          const reveal = room.phase === "ROUND_SUMMARY" || room.phase === "PODIUM";
          send(ws, { type: "room:state", snapshot: buildSnapshot(room, reveal) });
          broadcastState(room);
          break;
        }

        case "player:submit_answer": {
          const pin = String(msg.pin || "").trim();
          const room = rooms.get(pin);
          if (!room || room.phase !== "QUESTION") return;
          if (msg.questionIndex !== room.currentQuestionIndex) return;

          const player = room.players.get(msg.playerId);
          if (!player || player.hasAnsweredCurrent) return;

          const q = room.questions[room.currentQuestionIndex];
          if (!q || !room.questionStartedAt || !room.questionEndsAt) return;

          const now = Date.now();
          const totalMs = room.timeLimit * 1000;
          const remainingMs = Math.max(0, Math.min(totalMs, room.questionEndsAt - now));
          const isCorrect = msg.option === q.correctAnswer;

          player.hasAnsweredCurrent = true;
          player.answeredQuestionIndex = room.currentQuestionIndex;
          player.lastSelectedOption = msg.option;
          player.lastRoundCorrect = isCorrect;

          if (isCorrect) {
            const base = 500;
            const speedBonus = Math.round(500 * (remainingMs / totalMs));
            const newStreak = player.streak + 1;
            const streakBonus = newStreak >= 2 ? Math.min((newStreak - 1) * 100, 500) : 0;
            const total = base + speedBonus + streakBonus;

            player.score += total;
            player.streak = newStreak;
            player.correctCount += 1;
            player.lastRoundBase = base;
            player.lastRoundSpeedBonus = speedBonus;
            player.lastRoundStreakBonus = streakBonus;
            player.lastRoundPoints = total;
          } else {
            player.streak = 0;
            player.lastRoundBase = 0;
            player.lastRoundSpeedBonus = 0;
            player.lastRoundStreakBonus = 0;
            player.lastRoundPoints = 0;
          }

          room.lastActivityAt = now;

          // Check if all connected players answered
          const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
          const allAnswered =
            connectedPlayers.length > 0 && connectedPlayers.every((p) => p.hasAnsweredCurrent);

          if (allAnswered) {
            finishQuestionRound(room);
          } else {
            broadcastState(room);
          }
          break;
        }
      }
    });

    ws.on("close", () => {
      const meta = socketMeta.get(ws);
      if (!meta || !meta.pin) return;
      const room = rooms.get(meta.pin);
      if (!room) return;

      if (meta.role === "player" && meta.playerId) {
        const player = room.players.get(meta.playerId);
        if (player && player.ws === ws) {
          player.connected = false;
          player.ws = null;
          broadcastState(room);
        }
      } else if (meta.role === "host" && room.hostWs === ws) {
        room.hostWs = null;
      }
    });
  });
}
