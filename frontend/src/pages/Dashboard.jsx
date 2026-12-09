import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  RotateCcw,
  PlusCircle,
  BrainCircuit,
} from "lucide-react";
import { fetchStats } from "../services/vocabService";
import { useAuth } from "../hooks/useAuth";

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalWords: 0,
    newWords: 0,
    learningWords: 0,
    learnedWords: 0,
    needRevision: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadStats = async () => {
      try {
        const res = await fetchStats();
        if (res.success) {
          setStats(res.stats);
        }
      } catch (error) {
        console.error("Failed to fetch stats:", error);
      } finally {
        setLoading(false);
      }
    };
    loadStats();
  }, []);

  const masteryPercentage =
    stats.totalWords > 0
      ? Math.round((stats.learnedWords / stats.totalWords) * 100)
      : 0;

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500">Loading Dashboard...</div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-2xl p-7 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-md">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">
            {user?.name
              ? `Welcome, ${user.name}`
              : "Welcome to WordWise IELTS"}
          </h1>
          <p className="text-indigo-100 mt-1">
            Track your personal vocabulary, master pronunciations, and revise
            daily.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/add"
            className="bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-2.5 rounded-lg font-semibold flex items-center gap-2 text-sm shadow-sm"
          >
            <PlusCircle className="w-4 h-4" /> Add Word
          </Link>
          <Link
            to="/revision"
            className="bg-indigo-800 hover:bg-indigo-900 text-white px-4 py-2.5 rounded-lg font-semibold flex items-center gap-2 text-sm"
          >
            <BrainCircuit className="w-4 h-4" /> Start Revision
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Vocabulary"
          count={stats.totalWords}
          icon={<BookOpen className="w-6 h-6 text-indigo-600" />}
          bg="bg-indigo-50"
        />
        <StatCard
          title="New Words"
          count={stats.newWords}
          icon={<PlusCircle className="w-6 h-6 text-sky-600" />}
          bg="bg-sky-50"
        />
        <StatCard
          title="Learning"
          count={stats.learningWords}
          icon={<Clock className="w-6 h-6 text-amber-600" />}
          bg="bg-amber-50"
        />
        <StatCard
          title="Learned"
          count={stats.learnedWords}
          icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
          bg="bg-emerald-50"
        />
        <StatCard
          title="Need Revision"
          count={stats.needRevision}
          icon={<RotateCcw className="w-6 h-6 text-rose-600" />}
          bg="bg-rose-50"
        />
      </div>

      {/* Progress Tracker */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex justify-between items-center mb-2">
          <h2 className="text-lg font-bold text-slate-800">
            Overall Vocabulary Mastery
          </h2>
          <span className="text-sm font-bold text-indigo-600">
            {masteryPercentage}% Learned ({stats.learnedWords}/
            {stats.totalWords})
          </span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
          <div
            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${masteryPercentage}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ title, count, icon, bg }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4 shadow-sm">
    <div className={`p-3 rounded-lg ${bg}`}>{icon}</div>
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase">{title}</p>
      <p className="text-2xl font-bold text-slate-800">{count}</p>
    </div>
  </div>
);

export default Dashboard;
