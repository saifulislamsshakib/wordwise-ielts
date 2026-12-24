import express from "express";
import {
  getVocabStats,
  getAllVocab,
  createVocab,
  getSingleVocab,
  updateVocab,
  deleteVocab,
  getSpeakingSentences,
  checkSentenceGrammar,
} from "../controllers/vocabController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Protect all vocabulary routes so each user accesses only their own words
router.use(protect);

// Statistics & Speaking Sentences Routes
router.get("/stats", getVocabStats);
router.get("/speaking-sentences", getSpeakingSentences);
router.post("/check-sentence", checkSentenceGrammar);

// Base Routes ('/api/vocabulary')
router.route("/").get(getAllVocab).post(createVocab);

// ID-based Routes ('/api/vocabulary/:id')
router.route("/:id").get(getSingleVocab).put(updateVocab).delete(deleteVocab);

export default router;
