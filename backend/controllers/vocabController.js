import mongoose from "mongoose";
import Vocabulary from "../models/Vocabulary.js";

const ALLOWED_STATUSES = ["New", "Learning", "Learned", "Need Revision"];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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
