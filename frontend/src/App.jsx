import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";

import LandingPage from "./pages/LandingPage";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import { FeaturesPage, LegalPage } from "./pages/PublicPages";
import WorkspacePage from "./pages/WorkspacePage";
import LoadTestPage from "./pages/LoadTestPage";
import BulkCsvTestPage from "./pages/BulkCsvTestPage";
import ApiTesterPage from "./pages/ApiTesterPage";
import ResultDetailPage from "./pages/ResultDetailPage";
import AdminPage from "./pages/AdminPage";

function ProtectedRoute({ children, adminOnly = false, fullScreen = false }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-pink-50 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
        Loading WebTest 360...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/dashboard" replace />;
  if (fullScreen) return children;
  return <Layout>{children}</Layout>;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-pink-50 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
        Loading WebTest 360...
      </div>
    );
  }
  if (user) return <Navigate to="/api-tester" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/features" element={<FeaturesPage />} />
      <Route path="/terms" element={<LegalPage type="terms" />} />
      <Route path="/privacy" element={<LegalPage type="privacy" />} />
      <Route path="/acceptable-use" element={<LegalPage type="aup" />} />
      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        }
      />

      <Route path="/dashboard" element={<Navigate to="/api-tester" replace />} />
      <Route
        path="/workspace"
        element={
          <ProtectedRoute>
            <WorkspacePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/load-test"
        element={
          <ProtectedRoute>
            <LoadTestPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bulk-csv"
        element={
          <ProtectedRoute>
            <BulkCsvTestPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/api-tester"
        element={
          <ProtectedRoute fullScreen>
            <ApiTesterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/results/:runId"
        element={
          <ProtectedRoute>
            <ResultDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <AdminPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
