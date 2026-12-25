import { useEffect, useState } from "react";
import {
  Volume2,
  Eye,
  CheckCircle,
  RotateCcw,
  ArrowRight,
  MessageSquareQuote,
  Send,
  Loader2,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import {
  fetchVocabList,
  updateVocabInDB,
  fetchSpeakingSentences,
  checkSentenceWithAPI,
} from "../services/vocabService";
import { speakEnglishWord } from "../utils/speech";

const buildMcqOptionsForIndex = (wordList, index) => {
  const target = wordList[index];
  if (!target || wordList.length < 4) return [];
  const otherWords = wordList.filter((w) => w._id !== target._id);
  const randomDistractors = [...otherWords]
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  return [...randomDistractors, target].sort(() => Math.random() - 0.5);
};

const RevisionCenter = () => {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("flashcard"); // 'flashcard' | 'mcq' | 'sentence'
  const [direction, setDirection] = useState("en-bn"); // 'en-bn' | 'bn-en'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  // MCQ States
  const [mcqOptions, setMcqOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [score, setScore] = useState(0);

  // Sentence Quiz States
  const [userSentence, setUserSentence] = useState("");
  const [checkingSentence, setCheckingSentence] = useState(false);
  const [sentenceFeedback, setSentenceFeedback] = useState(null);
  const [practicedWordIds, setPracticedWordIds] = useState([]);
  const [examplesCache, setExamplesCache] = useState({});
  const [showExamples, setShowExamples] = useState(false);
  const [loadingExamples, setLoadingExamples] = useState(false);
  const [examplesError, setExamplesError] = useState("");

  useEffect(() => {
    const loadWords = async () => {
      try {
        const res = await fetchVocabList({ limit: 100 });
        if (res.success && res.words.length > 0) {
          const shuffled = [...res.words].sort(() => Math.random() - 0.5);
          setWords(shuffled);
          setMcqOptions(buildMcqOptionsForIndex(shuffled, 0));
        }
      } catch (error) {
        console.error("Failed to fetch revision words:", error);
      } finally {
        setLoading(false);
      }
    };
    loadWords();
  }, []);

  const currentWord = words[currentIndex];

  const resetCardStates = (nextIndex) => {
    setShowAnswer(false);
    setSelectedOption(null);
    setUserSentence("");
    setCheckingSentence(false);
    setSentenceFeedback(null);
    setShowExamples(false);
    setExamplesError("");
    if (typeof nextIndex === "number") {
      setMcqOptions(buildMcqOptionsForIndex(words, nextIndex));
    }
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    resetCardStates(currentIndex);
  };

  const handleNext = () => {
    const nextIndex = (currentIndex + 1) % words.length;
    setCurrentIndex(nextIndex);
    resetCardStates(nextIndex);
  };

  const handleMarkStatus = async (status) => {
    if (!currentWord) return;
    await updateVocabInDB(currentWord._id, { learningStatus: status });
    handleNext();
  };

  const handleMcqAnswer = (option) => {
    if (selectedOption) return;
    setSelectedOption(option._id);
    if (option._id === currentWord._id) {
      setScore((prev) => prev + 1);
    }
  };

  const handleCheckSentence = async (e) => {
    e.preventDefault();
    if (!currentWord) return;

    const trimmed = userSentence.trim();
    if (!trimmed) {
      setSentenceFeedback({
        isValid: false,
        title: "Please write a sentence first.",
        issues: [
          'Write a sentence using the word above, or click the "Sentence" button below to learn 1-3 daily speaking examples.',
        ],
        suggestions: [],
      });
      return;
    }

    setCheckingSentence(true);
    setSentenceFeedback(null);

    try {
      const res = await checkSentenceWithAPI({
        sentence: trimmed,
        word: currentWord.englishWord,
        partOfSpeech: currentWord.partOfSpeech,
        savedExample: currentWord.exampleSentence || "",
      });

      if (res.success) {
        if (res.isValid) {
          setSentenceFeedback({
            isValid: true,
            title: `Great speaking practice! Your sentence is grammatically correct and uses "${currentWord.englishWord}" naturally.`,
            issues: [],
            suggestions: [],
          });
          setPracticedWordIds((prev) =>
            prev.includes(currentWord._id) ? prev : [...prev, currentWord._id],
          );
        } else {
          setSentenceFeedback({
            isValid: false,
            title: "This sentence is not grammatically complete or correct yet.",
            issues: (res.issues || []).map((i) => i.message),
            suggestions: res.suggestions || [],
          });
        }
      }
    } catch (error) {
      console.error("Grammar check failed:", error);
      setSentenceFeedback({
        isValid: false,
        title: "Could not check grammar right now.",
        issues: [
          error.response?.data?.message ||
            "Please try again in a moment, or click the Sentence button for examples.",
        ],
        suggestions: [],
      });
    } finally {
      setCheckingSentence(false);
    }
  };

  const handleToggleExampleSentences = async () => {
    if (!currentWord) return;

    if (showExamples) {
      setShowExamples(false);
      return;
    }

    setShowExamples(true);
    setExamplesError("");

    if (examplesCache[currentWord._id]) {
      return;
    }

    setLoadingExamples(true);
    try {
      const res = await fetchSpeakingSentences({
        word: currentWord.englishWord,
        partOfSpeech: currentWord.partOfSpeech,
        savedExample: currentWord.exampleSentence || "",
      });

      if (res.success && Array.isArray(res.sentences)) {
        setExamplesCache((prev) => ({
          ...prev,
          [currentWord._id]: res.sentences,
        }));
      } else {
        setExamplesError("Could not load example sentences right now.");
      }
    } catch (error) {
      console.error("Failed to fetch speaking sentences:", error);
      setExamplesError("Could not load example sentences. Please try again.");
    } finally {
      setLoadingExamples(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto p-12 text-center text-slate-500">
        Loading revision words...
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="max-w-2xl mx-auto p-12 text-center text-slate-600">
        Add at least a few words to your library first to start revision!
      </div>
    );
  }

  const currentExamples = currentWord ? examplesCache[currentWord._id] || [] : [];

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 sm:gap-4 mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
          Revision Center
        </h1>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 sm:flex bg-slate-200 p-1 rounded-lg gap-1 w-full sm:w-auto">
          <button
            onClick={() => handleModeChange("flashcard")}
            className={`px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-md text-xs sm:text-sm font-semibold transition text-center ${
              mode === "flashcard"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Flashcards
          </button>
          <button
            onClick={() => handleModeChange("mcq")}
            disabled={words.length < 4}
            title={words.length < 4 ? "Need at least 4 words for MCQ" : ""}
            className={`px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-md text-xs sm:text-sm font-semibold transition text-center disabled:opacity-50 ${
              mode === "mcq"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            MCQ {words.length < 4 && "(4+)"}
          </button>
          <button
            onClick={() => handleModeChange("sentence")}
            className={`px-2 sm:px-3.5 py-2 sm:py-1.5 rounded-md text-xs sm:text-sm font-semibold transition text-center ${
              mode === "sentence"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sentence
          </button>
        </div>
      </div>

      {/* FLASHCARD MODE */}
      {mode === "flashcard" && currentWord && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-sm text-center space-y-6">
          <div className="flex justify-between items-center text-xs font-semibold text-slate-400">
            <span>
              Card {currentIndex + 1} of {words.length}
            </span>
            <button
              onClick={() => {
                setDirection(direction === "en-bn" ? "bn-en" : "en-bn");
                setShowAnswer(false);
              }}
              className="text-indigo-600 hover:underline"
            >
              Mode:{" "}
              {direction === "en-bn" ? "English → Bangla" : "Bangla → English"}
            </button>
          </div>

          {/* Question Side */}
          <div className="py-6">
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">
              {direction === "en-bn"
                ? "What is the Bangla meaning of:"
                : "What is the English word for:"}
            </p>
            <div className="flex items-center justify-center gap-3">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-800 capitalize">
                {direction === "en-bn"
                  ? currentWord.englishWord
                  : currentWord.banglaMeaning}
              </h2>
              {direction === "en-bn" && (
                <button
                  onClick={() => speakEnglishWord(currentWord.englishWord)}
                  className="p-2.5 bg-indigo-50 text-indigo-600 rounded-full hover:bg-indigo-100"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Answer Reveal */}
          {!showAnswer ? (
            <button
              onClick={() => setShowAnswer(true)}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold inline-flex items-center gap-2"
            >
              <Eye className="w-4 h-4" /> Show Answer
            </button>
          ) : (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-2 animate-fadeIn">
              <p className="text-2xl font-bold text-emerald-700 capitalize">
                {direction === "en-bn"
                  ? currentWord.banglaMeaning
                  : currentWord.englishWord}
              </p>
              {currentWord.banglaPronunciation && (
                <p className="text-sm text-slate-600">
                  উচ্চারণ: {currentWord.banglaPronunciation}
                </p>
              )}
              {currentWord.exampleSentence && (
                <p className="text-sm text-slate-600 italic pt-2">
                  "{currentWord.exampleSentence}"
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => handleMarkStatus("Need Revision")}
              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Need Revision
            </button>
            <button
              onClick={() => handleMarkStatus("Learned")}
              className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" /> Mark as Learned
            </button>
            <button
              onClick={handleNext}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MCQ QUIZ MODE */}
      {mode === "mcq" && currentWord && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-sm space-y-6">
          <div className="flex justify-between text-sm font-semibold text-slate-500">
            <span>
              Question {currentIndex + 1} / {words.length}
            </span>
            <span className="text-emerald-600">Score: {score}</span>
          </div>

          <div className="text-center py-4">
            <p className="text-xs uppercase text-slate-400 mb-1">
              Select the correct Bangla meaning:
            </p>
            <h2 className="text-3xl font-bold text-slate-800 capitalize">
              {currentWord.englishWord}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mcqOptions.map((option) => {
              let btnStyle =
                "bg-white border-slate-300 hover:bg-slate-50 text-slate-800";
              if (selectedOption) {
                if (option._id === currentWord._id) {
                  btnStyle =
                    "bg-emerald-100 border-emerald-500 text-emerald-900 font-bold";
                } else if (option._id === selectedOption) {
                  btnStyle = "bg-rose-100 border-rose-500 text-rose-900";
                }
              }

              return (
                <button
                  key={option._id}
                  onClick={() => handleMcqAnswer(option)}
                  className={`p-4 border-2 rounded-xl text-left transition ${btnStyle}`}
                >
                  {option.banglaMeaning}
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div className="text-right">
              <button
                onClick={handleNext}
                className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg font-semibold inline-flex items-center gap-2"
              >
                Next Question <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* SENTENCE QUIZ MODE (Daily Speaking Practice) */}
      {mode === "sentence" && currentWord && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-sm space-y-6">
          <div className="flex justify-between text-sm font-semibold text-slate-500">
            <span>
              Word {currentIndex + 1} / {words.length}
            </span>
            <span className="text-indigo-600">
              Practiced: {practicedWordIds.length}
            </span>
          </div>

          {/* Target Word Prompt */}
          <div className="text-center py-4 bg-slate-50 border border-slate-200 rounded-xl px-4">
            <p className="text-xs uppercase tracking-wider text-slate-400 mb-2">
              Make a daily speaking sentence using this word:
            </p>
            <div className="flex items-center justify-center gap-3">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-800 capitalize break-words">
                {currentWord.englishWord}
              </h2>
              <button
                type="button"
                onClick={() => speakEnglishWord(currentWord.englishWord)}
                title="Listen Pronunciation"
                className="p-2.5 bg-indigo-100 text-indigo-600 rounded-full hover:bg-indigo-200 transition"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
              {currentWord.partOfSpeech && (
                <span className="px-2.5 py-0.5 bg-white border border-slate-200 rounded-full italic">
                  {currentWord.partOfSpeech}
                </span>
              )}
              {currentWord.ipaPronunciation && (
                <span>{currentWord.ipaPronunciation}</span>
              )}
            </div>

            <p className="mt-3 text-base font-semibold text-indigo-700">
              {currentWord.banglaMeaning}
            </p>
          </div>

          {/* User Sentence Input Form */}
          <form onSubmit={handleCheckSentence} className="space-y-4">
            <div>
              <label
                htmlFor="speaking-sentence-input"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Your Daily Speaking Sentence
              </label>
              <textarea
                id="speaking-sentence-input"
                rows="3"
                value={userSentence}
                onChange={(e) => {
                  setUserSentence(e.target.value);
                  if (sentenceFeedback) setSentenceFeedback(null);
                }}
                placeholder={`Write a natural daily sentence using "${currentWord.englishWord}"...`}
                className="w-full px-4 py-3 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Action Buttons: Check Sentence, Sentence (Examples), Listen */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="submit"
                disabled={checkingSentence}
                className="flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition disabled:opacity-60"
              >
                {checkingSentence ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {checkingSentence ? "Checking..." : "Check Sentence"}
              </button>

              <button
                type="button"
                onClick={handleToggleExampleSentences}
                className={`flex-1 sm:flex-none justify-center px-4 sm:px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center gap-2 border transition ${
                  showExamples
                    ? "bg-amber-100 border-amber-300 text-amber-900"
                    : "bg-amber-50 border-amber-200 hover:bg-amber-100 text-amber-800"
                }`}
              >
                <MessageSquareQuote className="w-4 h-4" /> Sentence
              </button>

              {userSentence.trim() && (
                <button
                  type="button"
                  onClick={() => speakEnglishWord(userSentence.trim())}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-sm inline-flex items-center gap-2 transition"
                >
                  <Volume2 className="w-4 h-4" /> Speak My Sentence
                </button>
              )}
            </div>
          </form>

          {/* User Sentence Grammar Feedback & Suggestions */}
          {sentenceFeedback && (
            <div
              className={`p-4 rounded-xl border text-sm space-y-3 ${
                sentenceFeedback.isValid
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              <div className="flex items-start gap-2 font-semibold">
                {sentenceFeedback.isValid ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{sentenceFeedback.title}</span>
              </div>

              {sentenceFeedback.issues?.length > 0 && (
                <ul className="list-disc pl-6 space-y-1 text-xs sm:text-sm text-rose-800">
                  {sentenceFeedback.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}

              {sentenceFeedback.suggestions?.length > 0 && (
                <div className="pt-2 border-t border-rose-200/70 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                    Suggested Correct Sentences:
                  </p>
                  <div className="space-y-2">
                    {sentenceFeedback.suggestions.map((suggestion, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-rose-200 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-slate-800"
                      >
                        <span className="text-sm font-medium break-words min-w-0">
                          {suggestion}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => speakEnglishWord(suggestion)}
                            title="Listen Suggestion"
                            className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-full transition"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUserSentence(suggestion);
                              setSentenceFeedback(null);
                            }}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition"
                          >
                            Use
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1-3 Speaking Example Sentences Panel */}
          {showExamples && (
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Daily Speaking Sentences with &ldquo;{currentWord.englishWord}&rdquo;
                </h3>
                <span className="text-xs text-indigo-600 font-medium">
                  Listen &amp; repeat aloud
                </span>
              </div>

              {loadingExamples ? (
                <div className="py-4 flex items-center justify-center gap-2 text-sm text-indigo-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Finding speaking sentences...
                </div>
              ) : examplesError ? (
                <p className="text-sm text-rose-600">{examplesError}</p>
              ) : (
                <div className="space-y-2.5">
                  {currentExamples.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-indigo-100 rounded-lg p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 text-sm text-slate-800 min-w-0">
                        <span className="font-bold text-indigo-600 shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="break-words">{item.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakEnglishWord(item.text)}
                        title="Listen Sentence"
                        className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-full shrink-0 transition"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => handleMarkStatus("Need Revision")}
              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Need Revision
            </button>
            <button
              type="button"
              onClick={() => handleMarkStatus("Learned")}
              className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" /> Mark as Learned
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-semibold flex items-center gap-1.5"
            >
              Next Word <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RevisionCenter;
