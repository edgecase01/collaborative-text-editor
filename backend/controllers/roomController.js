import * as roomService from "../services/roomService.js";

export async function createRoom(req, res) {
  const room = await roomService.createRoom();
  return res.status(201).json(room);
}

export async function getRoom(req, res) {
  const room = await roomService.getRoom(req.params.roomCode);
  return res.status(200).json(room);
}
