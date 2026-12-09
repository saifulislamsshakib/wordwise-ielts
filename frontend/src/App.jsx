import {
  BrowserRouter as Router,
  Routes,
  Route,
  NavLink,
  Navigate,
  useNavigate,
} from "react-router-dom";
import {
  BookMarked,
  LayoutDashboard,
  PlusCircle,
  BrainCircuit,
  Library,
  LogOut,
  LogIn,
  UserPlus,
  User as UserIcon,
} from "lucide-react";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./hooks/useAuth";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import Dashboard from "./pages/Dashboard";
import AddWord from "./pages/AddWord";
import MyVocabulary from "./pages/MyVocabulary";
import RevisionCenter from "./pages/RevisionCenter";
import Login from "./pages/Login";
import Register from "./pages/Register";

function AppShell() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition ${
      isActive
        ? "bg-indigo-600 text-white"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <NavLink
            to="/"
            className="flex items-center gap-2 text-indigo-700 font-bold text-xl shrink-0"
          >
            <BookMarked className="w-6 h-6" />
            <span>WordWise IELTS</span>
          </NavLink>

          {isAuthenticated ? (
            <div className="flex items-center gap-1 sm:gap-2">
              <NavLink to="/" className={navLinkClass}>
                <LayoutDashboard className="w-4 h-4" />
                <span className="hidden md:inline">Dashboard</span>
              </NavLink>
              <NavLink to="/add" className={navLinkClass}>
                <PlusCircle className="w-4 h-4" />
                <span className="hidden md:inline">Add Word</span>
              </NavLink>
              <NavLink to="/vocabulary" className={navLinkClass}>
                <Library className="w-4 h-4" />
                <span className="hidden md:inline">My Vocabulary</span>
              </NavLink>
              <NavLink to="/revision" className={navLinkClass}>
                <BrainCircuit className="w-4 h-4" />
                <span className="hidden md:inline">Revision</span>
              </NavLink>

              <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block" />

              <div
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold max-w-[140px]"
                title={user?.email}
              >
                <UserIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span className="truncate">{user?.name}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-rose-600 hover:bg-rose-50 transition"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <NavLink to="/login" className={navLinkClass}>
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </NavLink>
              <NavLink to="/register" className={navLinkClass}>
                <UserPlus className="w-4 h-4" />
                <span>Sign Up</span>
              </NavLink>
            </div>
          )}
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="py-6">
        <Routes>
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            }
          />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/add"
            element={
              <ProtectedRoute>
                <AddWord />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vocabulary"
            element={
              <ProtectedRoute>
                <MyVocabulary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/revision"
            element={
              <ProtectedRoute>
                <RevisionCenter />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </Router>
  );
}

export default App;
