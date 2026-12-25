import { createClient } from "redis";

let redisClient = null;

export function getRedisClient() {
  return redisClient;
}

export async function connectRedis() {
  const url = process.env.REDIS_URL;
  if (!url) {
    console.log("REDIS_URL not set; rate limiting will use in-memory store.");
    return null;
  }

  const client = createClient({
    url,
    socket: {
      reconnectStrategy(retries) {
        if (retries > 5) return new Error("Max Redis reconnect attempts reached");
        return Math.min(retries * 200, 2000);
      },
    },
  });

  client.on("error", (err) => {
    console.error("Redis client error:", err.message);
  });

  try {
    await client.connect();
    redisClient = client;
    console.log("Connected to Redis for persistent rate limiting.");
    return client;
  } catch (err) {
    console.error("Failed to connect to Redis, falling back to in-memory rate limiting:", err.message);
    try {
      await client.disconnect();
    } catch {}
    redisClient = null;
    return null;
  }
}

export async function closeRedis() {
  if (!redisClient) return;
  try {
    await redisClient.quit();
  } catch {
    try {
      await redisClient.disconnect();
    } catch {}
  } finally {
    redisClient = null;
  }
}
