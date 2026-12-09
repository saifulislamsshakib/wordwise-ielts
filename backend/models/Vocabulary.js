import mongoose from "mongoose";

const vocabularySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    englishWord: {
      type: String,
      required: [true, "English word is required"],
      trim: true,
    },
    englishDefinition: {
      type: String,
      trim: true,
      default: "",
    },
    banglaMeaning: {
      type: String,
      required: [true, "Bangla meaning is required"],
      trim: true,
    },
    banglaPronunciation: {
      type: String,
      trim: true,
      default: "",
    },
    ipaPronunciation: {
      type: String,
      trim: true,
      default: "",
    },
    partOfSpeech: {
      type: String,
      trim: true,
      default: "noun",
    },
    exampleSentence: {
      type: String,
      trim: true,
      default: "",
    },
    banglaExample: {
      type: String,
      trim: true,
      default: "",
    },
    personalNote: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      trim: true,
      default: "General",
    },
    learningStatus: {
      type: String,
      enum: ["New", "Learning", "Learned", "Need Revision"],
      default: "New",
    },
  },
  {
    timestamps: true,
  },
);

vocabularySchema.index({ user: 1, createdAt: -1 });

const Vocabulary = mongoose.model("Vocabulary", vocabularySchema);
export default Vocabulary;
