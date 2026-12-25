import express from "express";
import * as aiController from "../controllers/aiController.js";
import { aiAskLimiter } from "../middleware/rateLimiters.js";

const router = express.Router({ mergeParams: true });

router.get("/messages", aiController.getMessages);
router.post("/ask", aiAskLimiter, aiController.ask);

export default router;
