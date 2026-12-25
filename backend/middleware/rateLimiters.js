import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { getRedisClient } from "../config/redis.js";

function createStore(name) {
  const client = getRedisClient();
  if (!client || !client.isOpen) {
    return undefined; // Falls back to express-rate-limit's default in-memory store
  }

  return new RedisStore({
    prefix: `rl:${name}:`,
    sendCommand: (...args) => client.sendCommand(args),
  });
}

function buildLimiter(name, options) {
  return rateLimit({
    ...options,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true, // Keep serving requests if Redis temporarily hiccups
    store: createStore(name),
  });
}

function createDeferredLimiter(name, options) {
  let instance = buildLimiter(name, options);
  const middleware = (req, res, next) => instance(req, res, next);
  middleware.reinitialize = () => {
    instance = buildLimiter(name, options);
  };
  return middleware;
}

export const apiLimiter = createDeferredLimiter("api", {
  windowMs: 15 * 60 * 1000,
  max: 600,
  message: { error: "Too many requests, please try again later." },
});

export const authLimiter = createDeferredLimiter("auth", {
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: "Too many auth attempts, please try again later." },
});

export const roomLookupLimiter = createDeferredLimiter("room_lookup", {
  windowMs: 5 * 60 * 1000,
  max: 60,
  message: { error: "Too many room lookup attempts, please slow down." },
});

export const aiAskLimiter = createDeferredLimiter("ai_ask", {
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: { error: "Too many AI requests, please wait a moment." },
});

/**
 * Re-initializes limiters with RedisStore once connectRedis() has completed.
 */
export function initRateLimiters() {
  apiLimiter.reinitialize();
  authLimiter.reinitialize();
  roomLookupLimiter.reinitialize();
  aiAskLimiter.reinitialize();
}
