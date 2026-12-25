export const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME || "collab_session";
export const IS_PRODUCTION = process.env.NODE_ENV === "production";
export const JWT_SECRET = process.env.JWT_SECRET || "dev-only-change-me-in-production";
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
export const COOKIE_SECURE =
  process.env.COOKIE_SECURE !== undefined
    ? process.env.COOKIE_SECURE === "true"
    : IS_PRODUCTION;
export const COOKIE_SAMESITE =
  process.env.COOKIE_SAMESITE || (COOKIE_SECURE ? "none" : "lax");

export function assertAuthConfig() {
  if (IS_PRODUCTION && (!process.env.JWT_SECRET || process.env.JWT_SECRET === "dev-only-change-me-in-production")) {
    throw new Error("JWT_SECRET must be set to a strong random value in production");
  }
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: COOKIE_SAMESITE,
    secure: COOKIE_SECURE,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

export function getClearCookieOptions() {
  return {
    httpOnly: true,
    sameSite: COOKIE_SAMESITE,
    secure: COOKIE_SECURE,
    path: "/",
  };
}
