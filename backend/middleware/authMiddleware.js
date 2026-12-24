import { AUTH_COOKIE_NAME } from "../config/auth.js";
import { getUserFromToken } from "../services/authService.js";
import AppError from "../errors/AppError.js";

export async function attachUser(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  req.user = token ? await getUserFromToken(token) : null;
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return next(new AppError(401, "Authentication required"));
  }
  next();
}
