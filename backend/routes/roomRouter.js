import express from "express";
import * as roomController from "../controllers/roomController.js";
import { roomLookupLimiter } from "../middleware/rateLimiters.js";
import documentRouter from "./documentRouter.js";
import aiRouter from "./aiRouter.js";

const router = express.Router();

router.post("/", roomController.createRoom);
router.get("/:roomCode", roomLookupLimiter, roomController.getRoom);
router.use("/:roomCode/documents", documentRouter);
router.use("/:roomCode/ai", aiRouter);

export default router;
