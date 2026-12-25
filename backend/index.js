import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import http from "http";
import authRouter from "./routes/authRouter.js";
import roomRouter from "./routes/roomRouter.js";
import historyRouter from "./routes/historyRouter.js";
import errorHandler from "./middleware/errorHandler.js";
import { attachUser } from "./middleware/authMiddleware.js";
import { apiLimiter, authLimiter, initRateLimiters } from "./middleware/rateLimiters.js";
import { assertAuthConfig } from "./config/auth.js";
import pool, { checkDbConnection } from "./config/db.js";
import { connectRedis, closeRedis } from "./config/redis.js";
import { initWebSocketServer } from "./websocket/websocketServer.js";

assertAuthConfig();
await connectRedis();
initRateLimiters();

const app = express();
const server = http.createServer(app);
const wss = initWebSocketServer(server);

const PORT = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Required behind Render/reverse proxies for secure cookies & rate limiting
app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-client-id",
      "x-ai-api-key",
      "x-ai-provider",
      "x-ai-model",
    ],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(attachUser);

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter, authRouter);
app.use("/api/rooms", roomRouter);
app.use("/api/history", historyRouter);

app.get("/health", async (req, res) => {
  try {
    await checkDbConnection();
    return res.json({ status: "ok", message: "Collaborative Editor API is running" });
  } catch (err) {
    console.error("Health check DB error:", err.message);
    return res.status(503).json({ status: "error", message: "Database unavailable" });
  }
});

app.use(errorHandler);

server.listen(PORT, () => {
  console.log(`Server is listening at PORT : ${PORT}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  wss.close(() => {
    server.close(async () => {
      try {
        await closeRedis();
        await pool.end();
      } finally {
        process.exit(0);
      }
    });
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
