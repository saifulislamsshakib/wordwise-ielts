import { useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  Volume2,
  Save,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  lookupEnglishWord,
  lookupBanglaWord,
  addVocabToDB,
} from "../services/vocabService";
import { speakEnglishWord } from "../utils/speech";

const INITIAL_FORM = {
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
};

const isBanglaText = (text) => /[\u0980-\u09FF]/.test(text);

const AddWord = () => {
  const [quickInput, setQuickInput] = useState("");
  const [banglaMatches, setBanglaMatches] = useState([]);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [formData, setFormData] = useState(INITIAL_FORM);

  const inputRef = useRef(null);
  const lastLookedUpRef = useRef("");

  const detectedMode = isBanglaText(quickInput) ? "bn" : "en";

  const performLookup = async (rawQuery, signal) => {
    const query = rawQuery.trim();
    if (!query) return null;

    if (isBanglaText(query)) {
      const bnData = await lookupBanglaWord(query, { signal });
      const englishCandidate = (bnData.mainTranslation || "").trim().toLowerCase();

      let enDetails = {
        englishDefinition: "",
        ipaPronunciation: "",
        partOfSpeech: "noun",
        exampleSentence: "",
      };

      if (englishCandidate) {
        enDetails = await lookupEnglishWord(englishCandidate, {
          signal,
          skipTranslation: true,
        });
      }

      return {
        matches: bnData.matches || [],
        fields: {
          englishWord: englishCandidate,
          banglaMeaning: query,
          englishDefinition: enDetails.englishDefinition,
          ipaPronunciation: enDetails.ipaPronunciation,
          partOfSpeech: enDetails.partOfSpeech,
          exampleSentence: enDetails.exampleSentence,
        },
      };
    }

    const enData = await lookupEnglishWord(query, { signal });
    return {
      matches: [],
      fields: {
        englishWord: enData.englishWord,
        banglaMeaning: enData.banglaMeaning,
        englishDefinition: enData.englishDefinition,
        ipaPronunciation: enData.ipaPronunciation,
        partOfSpeech: enData.partOfSpeech,
        exampleSentence: enData.exampleSentence,
      },
    };
  };

  // Auto-translate as user types (450ms debounce + cancels stale requests)
  useEffect(() => {
    const trimmed = quickInput.trim();
    if (!trimmed) {
      lastLookedUpRef.current = "";
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingLookup(true);
      setFeedback({ type: "", message: "" });

      try {
        const result = await performLookup(trimmed, controller.signal);
        if (!result) return;

        lastLookedUpRef.current = trimmed.toLowerCase();
        setBanglaMatches(result.matches);
        setFormData((prev) => ({
          ...prev,
          ...result.fields,
        }));
      } catch (err) {
        if (!axios.isCancel(err)) {
          setFeedback({
            type: "error",
            message:
              "Auto-translate failed. You can open Edit Details below to enter manually.",
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingLookup(false);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [quickInput]);

  const handleQuickInputChange = (e) => {
    const value = e.target.value;
    setQuickInput(value);
    if (!value.trim()) {
      setBanglaMatches([]);
      setLoadingLookup(false);
      setFormData((prev) => ({
        ...INITIAL_FORM,
        category: prev.category,
        learningStatus: prev.learningStatus,
      }));
    }
  };

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSelectEnglishMatch = async (selectedWord) => {
    setLoadingLookup(true);
    try {
      const details = await lookupEnglishWord(selectedWord, {
        skipTranslation: true,
      });
      setFormData((prev) => ({
        ...prev,
        englishWord: selectedWord.toLowerCase(),
        englishDefinition: details.englishDefinition,
        ipaPronunciation: details.ipaPronunciation,
        partOfSpeech: details.partOfSpeech,
        exampleSentence: details.exampleSentence,
      }));
    } catch {
      // Keep selected word even if dictionary lookup fails
      setFormData((prev) => ({
        ...prev,
        englishWord: selectedWord.toLowerCase(),
      }));
    } finally {
      setLoadingLookup(false);
    }
  };

  // One-click Save (auto-completes lookup if user hits Save before debounce finishes)
  const saveVocabulary = async (e) => {
    if (e) e.preventDefault();
    setFeedback({ type: "", message: "" });

    let payload = { ...formData };
    const trimmedQuery = quickInput.trim();

    setSaving(true);
    try {
      if (
        trimmedQuery &&
        (lastLookedUpRef.current !== trimmedQuery.toLowerCase() ||
          !payload.englishWord.trim() ||
          !payload.banglaMeaning.trim())
      ) {
        const result = await performLookup(trimmedQuery);
        if (result) {
          payload = { ...payload, ...result.fields };
          setFormData(payload);
          lastLookedUpRef.current = trimmedQuery.toLowerCase();
        }
      }

      if (!payload.englishWord.trim() || !payload.banglaMeaning.trim()) {
        setFeedback({
          type: "error",
          message:
            "English word and Bangla meaning are required. Open Edit Details below if translation could not be found.",
        });
        setShowDetails(true);
        return;
      }

      const res = await addVocabToDB(payload);
      if (res.success) {
        setFeedback({
          type: "success",
          message: `Saved "${payload.englishWord}" (${payload.banglaMeaning}) to My Vocabulary!`,
        });
        setFormData((prev) => ({
          ...INITIAL_FORM,
          category: prev.category,
          learningStatus: prev.learningStatus,
        }));
        setQuickInput("");
        setBanglaMatches([]);
        lastLookedUpRef.current = "";
        inputRef.current?.focus();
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

  const hasPreview =
    Boolean(formData.englishWord.trim()) || Boolean(formData.banglaMeaning.trim());

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 sm:p-6 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
          Add New Vocabulary
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Type in English or Bangla — translation appears automatically, then
          save in one click.
        </p>
      </div>

      {/* Quick Auto-Translate & One-Click Save Card */}
      <form
        onSubmit={saveVocabulary}
        className="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-indigo-950 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Instant Auto-Translate
          </span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-indigo-700">
            {quickInput.trim()
              ? detectedMode === "bn"
                ? "Auto-detected: Bangla → English"
                : "Auto-detected: English → Bangla"
              : "English ↔ Bangla Auto-Detect"}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={quickInput}
              onChange={handleQuickInputChange}
              placeholder="Type English (e.g., Ubiquitous) or Bangla (e.g., সর্বব্যাপী)..."
              autoFocus
              className="w-full px-4 py-3 pr-10 rounded-xl border border-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white text-slate-800 text-base"
            />
            {loadingLookup && (
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 absolute right-3.5 top-3.5" />
            )}
          </div>

          <button
            type="submit"
            disabled={saving || (!quickInput.trim() && !hasPreview)}
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-50 shrink-0"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            {saving ? "Saving..." : "Save Word"}
          </button>
        </div>

        {/* Instant Auto-Translated Preview */}
        {hasPreview && (
          <div className="bg-white border border-indigo-100 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg sm:text-xl font-bold text-slate-800 capitalize break-words">
                    {formData.englishWord || "..."}
                  </span>
                  {formData.partOfSpeech && (
                    <span className="text-xs italic px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {formData.partOfSpeech}
                    </span>
                  )}
                  {formData.ipaPronunciation && (
                    <span className="text-xs text-slate-500">
                      {formData.ipaPronunciation}
                    </span>
                  )}
                </div>

                <p className="text-lg font-semibold text-indigo-700">
                  {formData.banglaMeaning ||
                    (loadingLookup ? "Translating..." : "—")}
                </p>
              </div>

              {formData.englishWord && (
                <button
                  type="button"
                  onClick={() => speakEnglishWord(formData.englishWord)}
                  title="Listen Pronunciation"
                  className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-full shrink-0 transition"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              )}
            </div>

            {formData.englishDefinition && (
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-700">Definition: </span>
                {formData.englishDefinition}
              </p>
            )}

            {formData.exampleSentence && (
              <p className="text-xs text-slate-500 italic">
                &ldquo;{formData.exampleSentence}&rdquo;
              </p>
            )}

            {/* Bangla -> English Alternative Matches */}
            {banglaMatches.length > 0 && (
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-500 mb-1.5">
                  Other English matches (click to switch):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {banglaMatches.map((match, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => handleSelectEnglishMatch(match)}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                        formData.englishWord.toLowerCase() ===
                        match.toLowerCase()
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-50 border-indigo-200 hover:bg-indigo-50 text-indigo-800"
                      }`}
                    >
                      {match}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Quick Category & Toggle Optional Details */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium">Category:</span>
            <select
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="px-2.5 py-1.5 border border-indigo-200 rounded-lg bg-white text-slate-700 text-xs font-medium"
            >
              <option value="IELTS Academic">IELTS Academic</option>
              <option value="IELTS Speaking">IELTS Speaking</option>
              <option value="IELTS Writing">IELTS Writing</option>
              <option value="Daily Use">Daily Use</option>
              <option value="General">General</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
          >
            {showDetails ? (
              <>
                <ChevronUp className="w-4 h-4" /> Hide Edit / More Details
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" /> Edit / Add More Details
                (Optional)
              </>
            )}
          </button>
        </div>
      </form>

      {/* Feedback Alert */}
      {feedback.message && (
        <div
          className={`p-4 rounded-xl text-sm font-medium flex items-center gap-2 border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Optional Full Manual / Edit Form */}
      {showDetails && (
        <form
          onSubmit={saveVocabulary}
          className="bg-white shadow-sm border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5"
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

            {/* Bangla Pronunciation */}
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

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Learning Status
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
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Save className="w-5 h-5" />
            )}
            Save Vocabulary to Library
          </button>
        </form>
      )}
    </div>
  );
};

export default AddWord;
