import express from "express";
import {
  getVocabStats,
  getAllVocab,
  createVocab,
  getSingleVocab,
  updateVocab,
  deleteVocab,
} from "../controllers/vocabController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all vocabulary routes so each user accesses only their own words
router.use(protect);

// Statistics Route
router.get("/stats", getVocabStats);

// Base Routes ('/api/vocabulary')
router.route("/").get(getAllVocab).post(createVocab);

// ID-based Routes ('/api/vocabulary/:id')
router.route("/:id").get(getSingleVocab).put(updateVocab).delete(deleteVocab);

export default router;
