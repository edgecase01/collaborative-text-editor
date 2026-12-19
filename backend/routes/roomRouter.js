import express from "express";
import * as roomController from "../controllers/roomController.js";
import documentRouter from "./documentRouter.js";

const router = express.Router();

router.post("/", roomController.createRoom);
router.get("/:roomCode", roomController.getRoom);
router.use("/:roomCode/documents", documentRouter);

export default router;
