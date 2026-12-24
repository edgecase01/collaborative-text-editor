import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import * as userRepository from "../repositories/userRepository.js";
import * as historyRepository from "../repositories/historyRepository.js";
import * as roomRepository from "../repositories/roomRepository.js";
import { JWT_SECRET, JWT_EXPIRES_IN } from "../config/auth.js";
import AppError from "../errors/AppError.js";

const SALT_ROUNDS = 10;

function normalizeEmail(email) {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

async function linkRoomIfProvided(userId, rawRoomCode) {
  if (typeof rawRoomCode !== "string" || !rawRoomCode.trim()) return;
  const roomCode = rawRoomCode.trim().toUpperCase();
  const room = await roomRepository.findRoomByCode(roomCode);
  if (room) {
    await historyRepository.recordRoomVisit(userId, room.id);
  }
}

export async function register({ name, email, password, roomCode }) {
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = normalizeEmail(email);

  if (!cleanName || cleanName.length < 2) {
    throw new AppError(400, "Name must be at least 2 characters");
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new AppError(400, "Please provide a valid email address");
  }
  if (typeof password !== "string" || password.length < 8) {
    throw new AppError(400, "Password must be at least 8 characters");
  }

  const existing = await userRepository.findUserByEmail(cleanEmail);
  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await userRepository.createUser({
    name: cleanName.slice(0, 100),
    email: cleanEmail,
    passwordHash,
  });

  await linkRoomIfProvided(user.id, roomCode);
  const token = signToken(user);
  return { user, token };
}

export async function login({ email, password, roomCode }) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail || typeof password !== "string" || !password) {
    throw new AppError(400, "Email and password are required");
  }

  const userWithPassword = await userRepository.findUserByEmail(cleanEmail, true);
  if (!userWithPassword) {
    throw new AppError(401, "Invalid email or password");
  }

  const isMatch = await bcrypt.compare(password, userWithPassword.passwordHash);
  if (!isMatch) {
    throw new AppError(401, "Invalid email or password");
  }

  const user = {
    id: userWithPassword.id,
    name: userWithPassword.name,
    email: userWithPassword.email,
    createdAt: userWithPassword.createdAt,
    updatedAt: userWithPassword.updatedAt,
  };

  await linkRoomIfProvided(user.id, roomCode);
  const token = signToken(user);
  return { user, token };
}

export async function getUserFromToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) return null;
    return await userRepository.findUserById(userId);
  } catch {
    return null;
  }
}
