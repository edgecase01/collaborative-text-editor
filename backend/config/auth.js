export const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "collab_session";
export const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me-in-production";
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
export const COOKIE_SECURE = process.env.COOKIE_SECURE === "true";

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
}
