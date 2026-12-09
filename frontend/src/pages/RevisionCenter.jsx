import { useEffect, useState } from "react";
import { Volume2, Eye, CheckCircle, RotateCcw, ArrowRight } from "lucide-react";
import { fetchVocabList, updateVocabInDB } from "../services/vocabService";
import { speakEnglishWord } from "../utils/speech";

const RevisionCenter = () => {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("flashcard"); // 'flashcard' | 'mcq'
  const [direction, setDirection] = useState("en-bn"); // 'en-bn' | 'bn-en'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  // MCQ States
  const [mcqOptions, setMcqOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    const loadWords = async () => {
      try {
        const res = await fetchVocabList({ limit: 100 });
        if (res.success && res.words.length > 0) {
          const shuffled = [...res.words].sort(() => Math.random() - 0.5);
          setWords(shuffled);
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

  // MCQ
  useEffect(() => {
    if (mode === "mcq" && words.length >= 4 && currentWord) {
      const otherWords = words.filter((w) => w._id !== currentWord._id);
      const randomDistractors = otherWords
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);

      const options = [...randomDistractors, currentWord].sort(
        () => Math.random() - 0.5,
      );
      setMcqOptions(options);
      setSelectedOption(null);
    }
  }, [currentIndex, mode, words]);

  const handleNext = () => {
    setShowAnswer(false);
    setSelectedOption(null);
    setCurrentIndex((prev) => (prev + 1) % words.length);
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

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-slate-800">Revision Center</h1>

        {/* Mode Switcher */}
        <div className="flex bg-slate-200 p-1 rounded-lg">
          <button
            onClick={() => setMode("flashcard")}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold ${
              mode === "flashcard"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            Flashcards
          </button>
          <button
            onClick={() => setMode("mcq")}
            disabled={words.length < 4}
            title={words.length < 4 ? "Need at least 4 words for MCQ" : ""}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold disabled:opacity-50 ${
              mode === "mcq"
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600"
            }`}
          >
            MCQ Quiz {words.length < 4 && "(Min 4 words)"}
          </button>
        </div>
      </div>

      {/* FLASHCARD MODE */}
      {mode === "flashcard" && currentWord && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center space-y-6">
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
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-6">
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
    </div>
  );
};

export default RevisionCenter;
