import express from "express";
import {
  getVocabStats,
  getAllVocab,
  createVocab,
  getSingleVocab,
  updateVocab,
  deleteVocab,
} from "../controllers/vocabController.js";

const router = express.Router();

// Statistics Route
router.get("/stats", getVocabStats);

// Base Routes ('/api/vocabulary')
router.route("/").get(getAllVocab).post(createVocab);

// ID-based Routes ('/api/vocabulary/:id')
router.route("/:id").get(getSingleVocab).put(updateVocab).delete(deleteVocab);

export default router;
