import * as historyRepository from "../repositories/historyRepository.js";
import * as roomService from "./roomService.js";
import AppError from "../errors/AppError.js";

export async function getHistoryForUser(userId) {
  return historyRepository.getUserHistory(userId);
}

export async function removeFromHistory(userId, rawRoomCode) {
  const roomCode = roomService.normalizeRoomCode(rawRoomCode);
  if (!/^[A-Z0-9]{4,16}$/.test(roomCode)) {
    throw new AppError(400, "Invalid room code format");
  }
  const removed = await historyRepository.removeRoomFromHistory(userId, roomCode);
  if (!removed) {
    throw new AppError(404, "Room not found in your history");
  }
  return { success: true };
}
