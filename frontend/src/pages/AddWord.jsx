import { useState } from "react";
import { Search, Volume2, Save, Loader2, Sparkles } from "lucide-react";
import {
  lookupEnglishWord,
  lookupBanglaWord,
  addVocabToDB,
} from "../services/vocabService";
import { speakEnglishWord } from "../utils/speech";

const AddWord = () => {
  const [searchMode, setSearchMode] = useState("en"); // 'en' or 'bn'
  const [searchQuery, setSearchQuery] = useState("");
  const [banglaMatches, setBanglaMatches] = useState([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [formData, setFormData] = useState({
    englishWord: "",
    englishDefinition: "",
    banglaMeaning: "",
    banglaPronunciation: "",
    ipaPronunciation: "",
    partOfSpeech: "noun",
    exampleSentence: "",
    banglaExample: "",
    personalNote: "",
    category: "IELTS Academic",
    learningStatus: "New",
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Smart Auto Lookup
  const handleAutoLookup = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoadingLookup(true);
    setFeedback({ type: "", message: "" });
    setBanglaMatches([]);

    try {
      if (searchMode === "en") {
        const data = await lookupEnglishWord(searchQuery);
        setFormData((prev) => ({
          ...prev,
          englishWord: data.englishWord,
          englishDefinition: data.englishDefinition,
          banglaMeaning: data.banglaMeaning,
          ipaPronunciation: data.ipaPronunciation,
          partOfSpeech: data.partOfSpeech,
          exampleSentence: data.exampleSentence,
        }));
      } else {
        const bnData = await lookupBanglaWord(searchQuery);
        setBanglaMatches(bnData.matches);
        setFormData((prev) => ({
          ...prev,
          banglaMeaning: searchQuery.trim(),
          englishWord: bnData.mainTranslation.toLowerCase(),
        }));

        if (bnData.mainTranslation) {
          const enDetails = await lookupEnglishWord(bnData.mainTranslation);
          setFormData((prev) => ({
            ...prev,
            englishDefinition: enDetails.englishDefinition,
            ipaPronunciation: enDetails.ipaPronunciation,
            partOfSpeech: enDetails.partOfSpeech,
            exampleSentence: enDetails.exampleSentence,
          }));
        }
      }
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          "Auto-lookup failed. You can still enter details manually below.",
      });
    } finally {
      setLoadingLookup(false);
    }
  };

  const handleSelectEnglishMatch = async (selectedWord) => {
    setLoadingLookup(true);
    try {
      const details = await lookupEnglishWord(selectedWord);
      setFormData((prev) => ({
        ...prev,
        englishWord: selectedWord.toLowerCase(),
        englishDefinition: details.englishDefinition,
        ipaPronunciation: details.ipaPronunciation,
        partOfSpeech: details.partOfSpeech,
        exampleSentence: details.exampleSentence,
      }));
    } finally {
      setLoadingLookup(false);
    }
  };

  // MongoDB SAVE
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: "", message: "" });

    try {
      const res = await addVocabToDB(formData);
      if (res.success) {
        setFeedback({ type: "success", message: res.message });
        setFormData({
          englishWord: "",
          englishDefinition: "",
          banglaMeaning: "",
          banglaPronunciation: "",
          ipaPronunciation: "",
          partOfSpeech: "noun",
          exampleSentence: "",
          banglaExample: "",
          personalNote: "",
          category: "IELTS Academic",
          learningStatus: "New",
        });
        setSearchQuery("");
        setBanglaMatches([]);
      }
    } catch (error) {
      setFeedback({
        type: "error",
        message: error.response?.data?.message || "Failed to save vocabulary.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold text-slate-800 mb-6">
        Add New Vocabulary
      </h1>

      {/* Smart Lookup Box */}
      <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-5 mb-8">
        <div className="flex items-center gap-4 mb-4">
          <span className="text-sm font-semibold text-indigo-900 flex items-center gap-1">
            <Sparkles className="w-4 h-4" /> Smart Lookup Mode:
          </span>
          <button
            type="button"
            onClick={() => setSearchMode("en")}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              searchMode === "en"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            English → Bangla
          </button>
          <button
            type="button"
            onClick={() => setSearchMode("bn")}
            className={`px-3 py-1 rounded-md text-sm font-medium ${
              searchMode === "bn"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            Bangla → English
          </button>
        </div>

        <form onSubmit={handleAutoLookup} className="flex gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              searchMode === "en"
                ? "Enter an English word (e.g., Ubiquitous)..."
                : "বাংলা শব্দ লিখুন (যেমন: সর্বব্যাপী)..."
            }
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
          <button
            type="submit"
            disabled={loadingLookup}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 disabled:opacity-60"
          >
            {loadingLookup ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Lookup
          </button>
        </form>

        {/* Bangla -> English Possible Matches */}
        {banglaMatches.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-slate-600 mb-2">
              Possible English Matches (Click to select):
            </p>
            <div className="flex flex-wrap gap-2">
              {banglaMatches.map((match, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => handleSelectEnglishMatch(match)}
                  className="px-3 py-1 bg-white border border-indigo-200 hover:bg-indigo-100 text-indigo-800 rounded-full text-sm"
                >
                  {match}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Feedback Alert */}
      {feedback.message && (
        <div
          className={`p-4 rounded-lg mb-6 text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Manual / Retrieved Vocabulary Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white shadow-sm border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* English Word + Audio */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              English Word *
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                name="englishWord"
                required
                value={formData.englishWord}
                onChange={handleChange}
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              />
              <button
                type="button"
                onClick={() => speakEnglishWord(formData.englishWord)}
                title="Listen Pronunciation"
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Bangla Meaning */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bangla Meaning *
            </label>
            <input
              type="text"
              name="banglaMeaning"
              required
              value={formData.banglaMeaning}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* Bangla Pronunciation (Bengali Script) */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bengali-Script Pronunciation (উচ্চারণ)
            </label>
            <input
              type="text"
              name="banglaPronunciation"
              placeholder="যেমন: ইউবিকুইটাস"
              value={formData.banglaPronunciation}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* IPA Pronunciation */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              IPA Pronunciation
            </label>
            <input
              type="text"
              name="ipaPronunciation"
              placeholder="/juːˈbɪk.wɪ.təs/"
              value={formData.ipaPronunciation}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>

          {/* Part of Speech */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Part of Speech
            </label>
            <select
              name="partOfSpeech"
              value={formData.partOfSpeech}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
            >
              <option value="noun">Noun</option>
              <option value="verb">Verb</option>
              <option value="adjective">Adjective</option>
              <option value="adverb">Adverb</option>
              <option value="preposition">Preposition</option>
              <option value="idiom/phrase">Idiom / Phrase</option>
            </select>
          </div>

          {/* Category & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="IELTS Academic">IELTS Academic</option>
                <option value="IELTS Speaking">IELTS Speaking</option>
                <option value="IELTS Writing">IELTS Writing</option>
                <option value="Daily Use">Daily Use</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                name="learningStatus"
                value={formData.learningStatus}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="New">New</option>
                <option value="Learning">Learning</option>
                <option value="Learned">Learned</option>
                <option value="Need Revision">Need Revision</option>
              </select>
            </div>
          </div>
        </div>

        {/* English Definition */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            English Definition
          </label>
          <input
            type="text"
            name="englishDefinition"
            value={formData.englishDefinition}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>

        {/* Example Sentences */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              English Example Sentence
            </label>
            <textarea
              name="exampleSentence"
              rows="2"
              value={formData.exampleSentence}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bangla Example Translation
            </label>
            <textarea
              name="banglaExample"
              rows="2"
              value={formData.banglaExample}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>

        {/* Personal Note */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Personal Note / Mnemonic
          </label>
          <input
            type="text"
            name="personalNote"
            placeholder="মনে রাখার কোনো কৌশল বা নোট লিখুন..."
            value={formData.personalNote}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition"
        >
          {saving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Save className="w-5 h-5" />
          )}
          Save Vocabulary to Library
        </button>
      </form>
    </div>
  );
};

export default AddWord;
