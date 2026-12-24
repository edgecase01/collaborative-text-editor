import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import http from "http";
import authRouter from "./routes/authRouter.js";
import roomRouter from "./routes/roomRouter.js";
import historyRouter from "./routes/historyRouter.js";
import errorHandler from "./middleware/errorHandler.js";
import { attachUser } from "./middleware/authMiddleware.js";
import { checkDbConnection } from "./config/db.js";
import { initWebSocketServer } from "./websocket/websocketServer.js";

const app = express();
const server = http.createServer(app);

initWebSocketServer(server);

const PORT = Number(process.env.PORT || 3000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: CORS_ORIGIN,
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());
app.use(attachUser);

app.use("/api/auth", authRouter);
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
