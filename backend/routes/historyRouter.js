import express from "express";
import * as historyController from "../controllers/historyController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(requireAuth);
router.get("/", historyController.getHistory);
router.delete("/:roomCode", historyController.removeFromHistory);

export default router;
