import {
  BrowserRouter as Router,
  Routes,
  Route,
  NavLink,
} from "react-router-dom";
import {
  BookMarked,
  LayoutDashboard,
  PlusCircle,
  BrainCircuit,
  Library,
} from "lucide-react";
import Dashboard from "./pages/Dashboard";
import AddWord from "./pages/AddWord";
import MyVocabulary from "./pages/MyVocabulary";
import RevisionCenter from "./pages/RevisionCenter";

function App() {
  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
      isActive
        ? "bg-indigo-600 text-white"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <Router>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        {/* Top Navigation Bar */}
        <nav className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-700 font-bold text-xl">
              <BookMarked className="w-6 h-6" />
              <span>WordWise IELTS</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <NavLink to="/" className={navLinkClass}>
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </NavLink>
              <NavLink to="/add" className={navLinkClass}>
                <PlusCircle className="w-4 h-4" />
                <span className="hidden sm:inline">Add Word</span>
              </NavLink>
              <NavLink to="/vocabulary" className={navLinkClass}>
                <Library className="w-4 h-4" />
                <span className="hidden sm:inline">My Vocabulary</span>
              </NavLink>
              <NavLink to="/revision" className={navLinkClass}>
                <BrainCircuit className="w-4 h-4" />
                <span className="hidden sm:inline">Revision</span>
              </NavLink>
            </div>
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="py-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/add" element={<AddWord />} />
            <Route path="/vocabulary" element={<MyVocabulary />} />
            <Route path="/revision" element={<RevisionCenter />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
