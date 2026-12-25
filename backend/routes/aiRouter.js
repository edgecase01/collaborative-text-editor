import express from "express";
import * as aiController from "../controllers/aiController.js";

const router = express.Router({ mergeParams: true });

router.get("/messages", aiController.getMessages);
router.post("/ask", aiController.ask);

export default router;
