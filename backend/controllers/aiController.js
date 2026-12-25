import * as aiService from "../services/aiService.js";

export async function getMessages(req, res) {
  const messages = await aiService.getRoomMessages(req.params.roomCode);
  return res.status(200).json({ messages });
}

export async function ask(req, res) {
  const { question } = req.body || {};
  const provider = req.get("x-ai-provider") || undefined;
  const apiKey = req.get("x-ai-api-key") || undefined;
  const model = req.get("x-ai-model") || undefined;
  const clientId = req.get("x-client-id") || null;

  const result = await aiService.askRoomAI({
    roomCode: req.params.roomCode,
    user: req.user || null,
    question,
    provider,
    apiKey,
    model,
    clientId,
  });

  return res.status(201).json(result);
}
