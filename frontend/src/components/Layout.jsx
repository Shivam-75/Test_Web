import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Zap,
  FlaskConical,
  LayoutDashboard,
  History,
  Settings,
  UserCog,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const tabClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
      isActive
        ? "bg-pink-600 text-white shadow-sm"
        : "text-slate-700 hover:bg-pink-200/70"
    }`;

  return (
    <div className="app-pink min-h-screen bg-pink-50 text-slate-900 flex flex-col">
      {/* Unified Top Navbar (NO Sidebar) */}
      <header className="sticky top-0 z-30 h-13 shrink-0 bg-pink-100 border-b border-pink-200 px-3 sm:px-4 flex items-center justify-between gap-3">
        <Link to="/api-tester" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-pink-600 text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="text-sm font-extrabold text-slate-900 hidden sm:inline">
            WebTest <span className="font-light italic text-pink-600">360</span>
          </span>
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto">
          <NavLink to="/api-tester" className={tabClass}>
            <Zap className="w-3.5 h-3.5" /> API Studio
          </NavLink>
          <NavLink to="/workspace" className={tabClass}>
            <FlaskConical className="w-3.5 h-3.5" /> Load &amp; Checks
          </NavLink>
          {user?.role === "admin" && (
            <NavLink to="/admin" className={tabClass}>
              <Settings className="w-3.5 h-3.5" /> Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline text-xs font-semibold text-pink-800 bg-white border border-pink-200 px-2.5 py-1 rounded-full">
            {user?.name} ({String(user?.role || "user").replace("_", " ")})
          </span>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className="p-1.5 rounded-lg bg-white border border-pink-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-3 sm:p-4 w-full">{children}</main>
    </div>
  );
}
