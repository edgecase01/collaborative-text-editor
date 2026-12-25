import * as authService from "../services/authService.js";
import { AUTH_COOKIE_NAME, getAuthCookieOptions, getClearCookieOptions } from "../config/auth.js";
import AppError from "../errors/AppError.js";

export async function register(req, res) {
  const { name, email, password, roomCode } = req.body || {};
  const { user, token } = await authService.register({ name, email, password, roomCode });
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  return res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password, roomCode } = req.body || {};
  const { user, token } = await authService.login({ email, password, roomCode });
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  return res.status(200).json({ user });
}

export function logout(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());
  return res.status(200).json({ success: true });
}

export function me(req, res) {
  if (!req.user) {
    throw new AppError(401, "Not authenticated");
  }
  return res.status(200).json({ user: req.user });
}
