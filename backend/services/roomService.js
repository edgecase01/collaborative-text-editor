import { randomInt } from "node:crypto";
import * as roomRepository from "../repositories/roomRepository.js";
import * as documentRepository from "../repositories/documentRepository.js";
import AppError from "../errors/AppError.js";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 8;
const MAX_CODE_ATTEMPTS = 5;

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(rawCode) {
  if (typeof rawCode !== "string") return "";
  return rawCode.trim().toUpperCase();
}

export async function requireRoom(rawCode) {
  const roomCode = normalizeRoomCode(rawCode);
  if (!/^[A-Z0-9]{4,16}$/.test(roomCode)) {
    throw new AppError(400, "Invalid room code format");
  }

  const room = await roomRepository.findRoomByCode(roomCode);
  if (!room) {
    throw new AppError(404, "Room not found");
  }
  return room;
}

export async function createRoom() {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
    const roomCode = generateRoomCode();
    try {
      const { room, document } = await roomRepository.createRoomWithDefaultDocument(roomCode);
      return {
        roomCode: room.roomCode,
        createdAt: room.createdAt,
        documents: [document],
      };
    } catch (err) {
      // Retry on PostgreSQL unique_violation (23505)
      if (err.code === "23505" && attempt < MAX_CODE_ATTEMPTS - 1) {
        continue;
      }
      throw err;
    }
  }
  throw new AppError(500, "Failed to generate unique room code");
}

export async function getRoom(rawCode) {
  const room = await requireRoom(rawCode);
  const documents = await documentRepository.getDocumentsByRoomId(room.id);
  return {
    roomCode: room.roomCode,
    createdAt: room.createdAt,
    documents,
  };
}
