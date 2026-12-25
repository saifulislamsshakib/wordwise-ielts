import { useEffect, useState } from "react";
import {
  Search,
  Volume2,
  Trash2,
  FileSpreadsheet,
  Filter,
  BookOpen,
} from "lucide-react";
import {
  fetchVocabList,
  updateVocabInDB,
  deleteVocabFromDB,
} from "../services/vocabService";
import { speakEnglishWord } from "../utils/speech";
import { exportVocabularyToExcel } from "../utils/exportExcel";

const MyVocabulary = () => {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selectedWord, setSelectedWord] = useState(null); // Details Modal

  const loadVocabulary = async () => {
    setLoading(true);
    try {
      const res = await fetchVocabList({
        search,
        status: statusFilter,
        category: categoryFilter,
        limit: 100,
      });
      if (res.success) {
        setWords(res.words);
      }
    } catch (error) {
      console.error("Failed to fetch vocabulary:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      loadVocabulary();
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [search, statusFilter, categoryFilter]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await updateVocabInDB(id, { learningStatus: newStatus });
      if (res.success) {
        setWords((prev) =>
          prev.map((w) =>
            w._id === id ? { ...w, learningStatus: newStatus } : w,
          ),
        );
      }
    } catch (error) {
      alert("Failed to update status.");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this word?")) return;
    try {
      const res = await deleteVocabFromDB(id);
      if (res.success) {
        setWords((prev) => prev.filter((w) => w._id !== id));
      }
    } catch (error) {
      alert("Failed to delete vocabulary.");
    }
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "Learned":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "Learning":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "Need Revision":
        return "bg-rose-100 text-rose-800 border-rose-200";
      default:
        return "bg-sky-100 text-sky-800 border-sky-200";
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:p-6">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800">
            My Vocabulary Library
          </h1>
          <p className="text-sm text-slate-500">
            Showing {words.length} saved words
          </p>
        </div>

        <button
          onClick={() => exportVocabularyToExcel(words)}
          className="w-full md:w-auto justify-center bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-lg font-medium flex items-center gap-2 text-sm shadow-sm transition"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" /> Export to Excel (.xlsx)
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search English or Bangla..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="All">All Statuses</option>
            <option value="New">New</option>
            <option value="Learning">Learning</option>
            <option value="Learned">Learned</option>
            <option value="Need Revision">Need Revision</option>
          </select>
        </div>

        <div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="All">All Categories</option>
            <option value="IELTS Academic">IELTS Academic</option>
            <option value="IELTS Speaking">IELTS Speaking</option>
            <option value="IELTS Writing">IELTS Writing</option>
            <option value="Daily Use">Daily Use</option>
            <option value="General">General</option>
          </select>
        </div>
      </div>

      {/* Word Cards Grid */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading words...</div>
      ) : words.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-slate-200">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-medium">
            No vocabulary words found.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {words.map((word) => (
            <div
              key={word._id}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <h3
                      onClick={() => setSelectedWord(word)}
                      className="text-lg sm:text-xl font-bold text-slate-800 capitalize cursor-pointer hover:text-indigo-600 break-words"
                    >
                      {word.englishWord}
                    </h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className="italic">{word.partOfSpeech}</span>
                      {word.ipaPronunciation && (
                        <span>• {word.ipaPronunciation}</span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => speakEnglishWord(word.englishWord)}
                    className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-full"
                    title="Listen Pronunciation"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Bangla Meaning & Script Pronunciation */}
                <div className="mt-3 p-3 bg-slate-50 rounded-lg">
                  <p className="text-base font-semibold text-slate-800">
                    {word.banglaMeaning}
                  </p>
                  {word.banglaPronunciation && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      উচ্চারণ: {word.banglaPronunciation}
                    </p>
                  )}
                </div>

                {word.exampleSentence && (
                  <p className="text-xs text-slate-600 mt-3 line-clamp-2 italic">
                    "{word.exampleSentence}"
                  </p>
                )}
              </div>

              {/* Footer Controls */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <select
                  value={word.learningStatus}
                  onChange={(e) => handleStatusChange(word._id, e.target.value)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full border outline-none cursor-pointer ${getStatusBadgeColor(
                    word.learningStatus,
                  )}`}
                >
                  <option value="New">New</option>
                  <option value="Learning">Learning</option>
                  <option value="Learned">Learned</option>
                  <option value="Need Revision">Need Revision</option>
                </select>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedWord(word)}
                    className="text-xs text-indigo-600 hover:underline font-medium"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => handleDelete(word._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                    title="Delete Word"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Word Details Modal */}
      {selectedWord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 capitalize break-words">
                  {selectedWord.englishWord}
                </h2>
                <p className="text-sm text-slate-500">
                  {selectedWord.partOfSpeech} • {selectedWord.ipaPronunciation}{" "}
                  •{" "}
                  <span className="text-indigo-600 font-medium">
                    {selectedWord.category}
                  </span>
                </p>
              </div>
              <button
                onClick={() => speakEnglishWord(selectedWord.englishWord)}
                className="p-2.5 bg-indigo-100 text-indigo-700 rounded-full"
              >
                <Volume2 className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-indigo-50 p-4 rounded-xl">
              <p className="text-lg font-bold text-indigo-950">
                {selectedWord.banglaMeaning}
              </p>
              {selectedWord.banglaPronunciation && (
                <p className="text-sm text-indigo-700">
                  বাংলা উচ্চারণ: {selectedWord.banglaPronunciation}
                </p>
              )}
            </div>

            {selectedWord.englishDefinition && (
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-400">
                  Definition
                </h4>
                <p className="text-sm text-slate-700">
                  {selectedWord.englishDefinition}
                </p>
              </div>
            )}

            {selectedWord.exampleSentence && (
              <div>
                <h4 className="text-xs font-bold uppercase text-slate-400">
                  Example
                </h4>
                <p className="text-sm text-slate-800 italic">
                  "{selectedWord.exampleSentence}"
                </p>
                {selectedWord.banglaExample && (
                  <p className="text-sm text-slate-600 mt-1">
                    {selectedWord.banglaExample}
                  </p>
                )}
              </div>
            )}

            {selectedWord.personalNote && (
              <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                <h4 className="text-xs font-bold uppercase text-amber-700">
                  Personal Note
                </h4>
                <p className="text-sm text-amber-900">
                  {selectedWord.personalNote}
                </p>
              </div>
            )}

            <button
              onClick={() => setSelectedWord(null)}
              className="w-full py-2.5 bg-slate-800 text-white rounded-lg font-medium hover:bg-slate-900"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyVocabulary;
