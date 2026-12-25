import * as historyService from "../services/historyService.js";

export async function getHistory(req, res) {
  const rooms = await historyService.getHistoryForUser(req.user.id);
  return res.status(200).json({ rooms });
}

export async function removeFromHistory(req, res) {
  const result = await historyService.removeFromHistory(req.user.id, req.params.roomCode);
  return res.status(200).json(result);
}
