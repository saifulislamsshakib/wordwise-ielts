import mongoose from "mongoose";
import Vocabulary from "../models/Vocabulary.js";
import { evaluateUserSentence } from "../utils/grammarChecker.js";

const ALLOWED_STATUSES = ["New", "Learning", "Learned", "Need Revision"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildFallbackSpeakingSentences = (word, partOfSpeech = "noun") => {
  const cleanWord = word.trim();
  const pos = String(partOfSpeech).toLowerCase();

  if (pos.includes("verb")) {
    return [
      `I try to ${cleanWord} this carefully whenever I talk with people.`,
      `Can you explain how you usually ${cleanWord} in daily life?`,
      `Learning when to ${cleanWord} really helps in everyday conversations.`,
    ];
  }

  if (pos.includes("adj")) {
    return [
      `To be honest, that sounds very ${cleanWord} to me.`,
      `People often describe this situation as quite ${cleanWord} nowadays.`,
      `In daily life, a ${cleanWord} approach makes things much easier.`,
    ];
  }

  if (pos.includes("adv")) {
    return [
      `She spoke ${cleanWord} during our conversation this morning.`,
      `Things usually work out better when we act ${cleanWord}.`,
      `I noticed that people react ${cleanWord} in situations like that.`,
    ];
  }

  if (pos.includes("idiom") || pos.includes("phrase") || cleanWord.includes(" ")) {
    return [
      `In everyday conversation, people often say "${cleanWord}" to sound natural.`,
      `During our chat today, I found a great chance to use "${cleanWord}".`,
      `Knowing how to use "${cleanWord}" makes spoken English much smoother.`,
    ];
  }

  return [
    `In everyday life, "${cleanWord}" is a very useful word to know.`,
    `I heard someone talk about ${cleanWord} in a conversation today.`,
    `Could you give me a simple example of ${cleanWord} in daily speaking?`,
  ];
};

const isGoodSpeakingSentence = (sentence, targetWord) => {
  if (typeof sentence !== "string") return false;
  const trimmed = sentence.trim();
  if (trimmed.length < 12 || trimmed.length > 140) return false;
  const wordCount = trimmed.split(/\s+/).length;
  if (wordCount < 4 || wordCount > 22) return false;
  if (!trimmed.toLowerCase().includes(targetWord.toLowerCase())) return false;
  return true;
};

const collectSpeakingSentences = async ({
  word,
  partOfSpeech = "noun",
  savedExample = "",
  includeDictionary = true,
}) => {
  const collected = [];
  const seen = new Set();

  const addSentence = (text, source) => {
    if (typeof text !== "string") return;
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    collected.push({ text: clean, source });
  };

  if (savedExample) {
    addSentence(savedExample, "saved");
  }

  const isSingleWord = !/\s/.test(word);
  const encodedWord = encodeURIComponent(word.toLowerCase());

  const dictPromise =
    includeDictionary && isSingleWord
      ? fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodedWord}`, {
          signal: AbortSignal.timeout(3500),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null);

  const tatoebaQuery = isSingleWord ? word : `"${word}"`;
  const tatoebaPromise = fetch(
    `https://tatoeba.org/en/api_v0/search?from=eng&orphans=no&sort=relevance&query=${encodeURIComponent(
      tatoebaQuery,
    )}`,
    { signal: AbortSignal.timeout(3500) },
  )
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

  const [dictData, tatoebaData] = await Promise.all([
    dictPromise,
    tatoebaPromise,
  ]);

  if (Array.isArray(tatoebaData?.results)) {
    const candidates = tatoebaData.results
      .map((item) => item?.text)
      .filter((txt) => isGoodSpeakingSentence(txt, word))
      .sort((a, b) => a.length - b.length);

    for (const sentence of candidates) {
      if (collected.length >= 3) break;
      addSentence(sentence, "speaking");
    }
  }

  if (collected.length < 3 && Array.isArray(dictData)) {
    for (const entry of dictData) {
      if (collected.length >= 3) break;
      for (const meaning of entry?.meanings || []) {
        if (collected.length >= 3) break;
        for (const def of meaning?.definitions || []) {
          if (collected.length >= 3) break;
          if (isGoodSpeakingSentence(def?.example, word)) {
            addSentence(def.example, "dictionary");
          }
        }
      }
    }
  }

  if (collected.length < 3) {
    const fallbacks = buildFallbackSpeakingSentences(word, partOfSpeech);
    for (const sentence of fallbacks) {
      if (collected.length >= 3) break;
      addSentence(sentence, "practice");
    }
  }

  return collected.slice(0, 3);
};

export const getSpeakingSentences = async (req, res) => {
  try {
    const rawWord = typeof req.query.word === "string" ? req.query.word.trim() : "";
    const partOfSpeech =
      typeof req.query.partOfSpeech === "string"
        ? req.query.partOfSpeech.trim()
        : "noun";
    const savedExample =
      typeof req.query.savedExample === "string"
        ? req.query.savedExample.trim()
        : "";

    if (!rawWord || rawWord.length > 100) {
      return res.status(400).json({
        success: false,
        message: "A valid English word is required.",
      });
    }

    const sentences = await collectSpeakingSentences({
      word: rawWord,
      partOfSpeech,
      savedExample,
      includeDictionary: true,
    });

    return res.status(200).json({
      success: true,
      word: rawWord,
      sentences,
    });
  } catch (error) {
    console.error("Get speaking sentences error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load example sentences.",
    });
  }
};

export const checkSentenceGrammar = async (req, res) => {
  try {
    const { sentence, word, partOfSpeech = "noun", savedExample = "" } =
      req.body;

    if (typeof sentence !== "string" || !sentence.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please write a sentence to check.",
      });
    }

    if (typeof word !== "string" || !word.trim()) {
      return res.status(400).json({
        success: false,
        message: "Target word is required.",
      });
    }

    if (sentence.trim().length > 500) {
      return res.status(400).json({
        success: false,
        message: "Sentence is too long (max 500 characters).",
      });
    }

    const exampleObjects = await collectSpeakingSentences({
      word: word.trim(),
      partOfSpeech: String(partOfSpeech).trim(),
      savedExample: String(savedExample).trim(),
      includeDictionary: false,
    });

    const result = await evaluateUserSentence({
      sentence: sentence.trim(),
      word: word.trim(),
      exampleSuggestions: exampleObjects.map((item) => item.text),
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Check sentence grammar error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to check sentence grammar.",
    });
  }
};

export const getVocabStats = async (req, res) => {
  try {
    const userFilter = { user: req.user._id };
    const [totalWords, newWords, learningWords, learnedWords, needRevision] =
      await Promise.all([
        Vocabulary.countDocuments(userFilter),
        Vocabulary.countDocuments({ ...userFilter, learningStatus: "New" }),
        Vocabulary.countDocuments({ ...userFilter, learningStatus: "Learning" }),
        Vocabulary.countDocuments({ ...userFilter, learningStatus: "Learned" }),
        Vocabulary.countDocuments({
          ...userFilter,
          learningStatus: "Need Revision",
        }),
      ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalWords,
        newWords,
        learningWords,
        learnedWords,
        needRevision,
      },
    });
  } catch (error) {
    console.error("Get vocab stats error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const createVocab = async (req, res) => {
  try {
    const {
      englishWord,
      englishDefinition = "",
      banglaMeaning,
      banglaPronunciation = "",
      ipaPronunciation = "",
      partOfSpeech = "noun",
      exampleSentence = "",
      banglaExample = "",
      personalNote = "",
      category = "General",
      learningStatus = "New",
    } = req.body;

    if (
      typeof englishWord !== "string" ||
      typeof banglaMeaning !== "string" ||
      !englishWord.trim() ||
      !banglaMeaning.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "English word and Bangla meaning are required.",
      });
    }

    if (englishWord.trim().length > 100 || banglaMeaning.trim().length > 300) {
      return res.status(400).json({
        success: false,
        message:
          "English word (max 100) or Bangla meaning (max 300) is too long.",
      });
    }

    if (learningStatus && !ALLOWED_STATUSES.includes(learningStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid learning status provided.",
      });
    }

    const vocabulary = await Vocabulary.create({
      user: req.user._id,
      englishWord: englishWord.trim(),
      englishDefinition: String(englishDefinition).trim(),
      banglaMeaning: banglaMeaning.trim(),
      banglaPronunciation: String(banglaPronunciation).trim(),
      ipaPronunciation: String(ipaPronunciation).trim(),
      partOfSpeech: String(partOfSpeech).trim() || "noun",
      exampleSentence: String(exampleSentence).trim(),
      banglaExample: String(banglaExample).trim(),
      personalNote: String(personalNote).trim(),
      category: String(category).trim() || "General",
      learningStatus,
    });

    return res.status(201).json({
      success: true,
      message: "Vocabulary added successfully.",
      vocabulary,
    });
  } catch (error) {
    console.error("Create vocab error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const getAllVocab = async (req, res) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const { search, status, category } = req.query;

    if (
      !Number.isSafeInteger(page) ||
      !Number.isSafeInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be positive; limit must be between 1 and 100.",
      });
    }

    const filter = { user: req.user._id };

    if (typeof search === "string" && search.trim()) {
      const cleanSearch = escapeRegex(search.trim());
      filter.$or = [
        { englishWord: { $regex: cleanSearch, $options: "i" } },
        { banglaMeaning: { $regex: cleanSearch, $options: "i" } },
      ];
    }

    if (typeof status === "string" && status !== "All" && status.trim()) {
      filter.learningStatus = status.trim();
    }

    if (typeof category === "string" && category !== "All" && category.trim()) {
      filter.category = category.trim();
    }

    const [words, total] = await Promise.all([
      Vocabulary.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Vocabulary.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      words,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get all vocab error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const getSingleVocab = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vocabulary ID.",
      });
    }

    const vocabulary = await Vocabulary.findOne({
      _id: id,
      user: req.user._id,
    }).lean();

    if (!vocabulary) {
      return res.status(404).json({
        success: false,
        message: "Vocabulary not found.",
      });
    }

    return res.status(200).json({
      success: true,
      vocabulary,
    });
  } catch (error) {
    console.error("Get single vocab error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const updateVocab = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vocabulary ID.",
      });
    }

    const allowedFields = [
      "englishWord",
      "englishDefinition",
      "banglaMeaning",
      "banglaPronunciation",
      "ipaPronunciation",
      "partOfSpeech",
      "exampleSentence",
      "banglaExample",
      "personalNote",
      "category",
      "learningStatus",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string.`,
          });
        }
        updates[field] = req.body[field].trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update.",
      });
    }

    if (updates.englishWord !== undefined && !updates.englishWord) {
      return res.status(400).json({
        success: false,
        message: "English word cannot be empty.",
      });
    }

    if (updates.banglaMeaning !== undefined && !updates.banglaMeaning) {
      return res.status(400).json({
        success: false,
        message: "Bangla meaning cannot be empty.",
      });
    }

    if (
      updates.learningStatus !== undefined &&
      !ALLOWED_STATUSES.includes(updates.learningStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid learning status provided.",
      });
    }

    const vocabulary = await Vocabulary.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!vocabulary) {
      return res.status(404).json({
        success: false,
        message: "Vocabulary not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Vocabulary updated successfully.",
      vocabulary,
    });
  } catch (error) {
    console.error("Update vocab error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

export const deleteVocab = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vocabulary ID.",
      });
    }

    const vocabulary = await Vocabulary.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!vocabulary) {
      return res.status(404).json({
        success: false,
        message: "Vocabulary not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Vocabulary deleted successfully.",
    });
  } catch (error) {
    console.error("Delete vocab error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};
