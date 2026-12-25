import * as roomService from "./roomService.js";
import * as aiMessageRepository from "../repositories/aiMessageRepository.js";
import { ensureRoomIndexed } from "./rag/indexingQueue.js";
import { generateEmbeddings } from "./rag/embeddingService.js";
import { searchRoomChunks } from "./rag/vectorStore.js";
import { generateAnswer } from "./rag/llmService.js";
import * as roomManager from "../websocket/roomManager.js";
import AppError from "../errors/AppError.js";

function deduplicateSources(chunks) {
  const byDoc = new Map();
  for (const chunk of chunks) {
    const existing = byDoc.get(chunk.documentId);
    if (!existing || chunk.similarity > existing.similarity) {
      byDoc.set(chunk.documentId, {
        documentId: chunk.documentId,
        documentTitle: chunk.documentTitle,
        similarity: Number(chunk.similarity.toFixed(3)),
      });
    }
  }
  return Array.from(byDoc.values());
}

export async function getRoomMessages(rawRoomCode) {
  const room = await roomService.requireRoom(rawRoomCode);
  return aiMessageRepository.getMessagesByRoomId(room.id);
}

export async function askRoomAI({
  roomCode: rawRoomCode,
  user = null,
  question: rawQuestion,
  provider,
  apiKey,
  model,
  clientId = null,
}) {
  const question = typeof rawQuestion === "string" ? rawQuestion.trim() : "";
  if (!question) {
    throw new AppError(400, "Question cannot be empty");
  }
  if (!apiKey && !process.env.AI_API_KEY) {
    throw new AppError(400, "API key required. Add your own API key in AI Settings.");
  }

  const room = await roomService.requireRoom(rawRoomCode);

  // Ensure any edited/unindexed documents in the room are up to date before searching
  await ensureRoomIndexed(room.id);

  // Embed question & search relevant chunks across all documents in the room
  const [queryEmbedding] = await generateEmbeddings([question]);
  const contextChunks = await searchRoomChunks(room.id, queryEmbedding, 5);
  const sources = deduplicateSources(contextChunks);

  // Load recent conversation history for context
  const historyMessages = await aiMessageRepository.getMessagesByRoomId(room.id, 12);

  // Generate answer using the user's BYOK key (never persisted)
  const answer = await generateAnswer({
    provider,
    apiKey,
    model,
    question,
    contextChunks,
    historyMessages,
  });

  // Save both messages to shared room history
  const savedUserMsg = await aiMessageRepository.createMessage({
    roomId: room.id,
    userId: user?.id || null,
    role: "user",
    content: question,
  });
  savedUserMsg.userName = user?.name || null;

  const savedAssistantMsg = await aiMessageRepository.createMessage({
    roomId: room.id,
    userId: null,
    role: "assistant",
    content: answer,
  });

  // Broadcast to everyone in the room (excluding sender, who gets them in HTTP response)
  roomManager.broadcastToRoom(
    room.roomCode,
    "AI_MESSAGE_CREATED",
    { roomCode: room.roomCode, message: savedUserMsg },
    clientId
  );
  roomManager.broadcastToRoom(
    room.roomCode,
    "AI_MESSAGE_CREATED",
    { roomCode: room.roomCode, message: savedAssistantMsg, sources },
    clientId
  );

  return {
    userMessage: savedUserMsg,
    assistantMessage: savedAssistantMsg,
    sources,
  };
}
