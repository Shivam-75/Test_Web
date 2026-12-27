import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Globe,
  Lock,
  ShieldCheck,
  Gauge,
  Terminal,
  Play,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { api } from "../api/client";

const MODULES = [
  { id: "http_check", label: "HTTP Check", icon: Globe, desc: "Status, latency & redirect chain" },
  { id: "ssl_check", label: "SSL / TLS", icon: Lock, desc: "Certificate validity & expiry" },
  { id: "security_scan", label: "Security Scan", icon: ShieldCheck, desc: "Passive headers, cookies & CORS" },
  { id: "load_test", label: "Load Test", icon: Gauge, desc: "Bounded VUs & latency percentiles" },

];

export default function WorkspacePage() {
  const navigate = useNavigate();

  const [targetUrl, setTargetUrl] = useState(import.meta.env.VITE_DEFAULT_TEST_URL || "");
  const [activeModule, setActiveModule] = useState("http_check");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  // Autocannon Load test config
  const [virtualUsers, setVirtualUsers] = useState(10);
  const [durationSec, setDurationSec] = useState(10);
  const [pipelining, setPipelining] = useState(1);
  const [method, setMethod] = useState("GET");
  const [profile, setProfile] = useState("baseline");

  const currentModule = MODULES.find((m) => m.id === activeModule);

  const handleRunTest = async () => {
    if (!targetUrl.trim()) return setError("Please enter a valid URL.");
    setError("");
    setRunning(true);

    try {
      const configuration =
        activeModule === "load_test"
          ? {
            virtualUsers: Number(virtualUsers),
            connections: Number(virtualUsers),
            durationSec: Number(durationSec),
            pipelining: Number(pipelining),
            method,
            profile,
          }
          : {};

      const res = await api.post("/test-runs", {
        targetUrl: targetUrl.trim(),
        module: activeModule,
        configuration,
        authorizationConfirmed: true,
      });
      navigate(`/results/${res.testRun._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Testing Workspace</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Enter any URL directly to run HTTP checks, SSL/TLS inspection, passive security scans, or
          bounded load tests.
        </p>
      </div>

      {/* Direct URL Bar */}
      <div className="bg-white border border-pink-200 rounded-2xl p-5 shadow-xs space-y-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-pink-700">
          Target URL
        </label>
        <input
          type="url"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="https://example.com or http://localhost:5001/api/health"
          className="w-full px-4 py-3 rounded-xl border border-pink-300 bg-pink-50/40 text-sm font-mono text-slate-900 focus:border-pink-600"
        />
      </div>

      {/* Module Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {MODULES.map((m) => {
          const Icon = m.icon;
          const active = activeModule === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                if (m.id === "api_test") {
                  navigate("/api-tester");
                  return;
                }
                setActiveModule(m.id);
                setError("");
              }}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${active
                  ? "bg-pink-100 border-pink-500 text-pink-900 shadow-xs"
                  : "bg-white border-pink-200 text-slate-700 hover:bg-pink-50"
                }`}
            >
              <Icon className={`w-5 h-5 mb-2 ${active ? "text-pink-600" : "text-slate-500"}`} />
              <p className="text-sm font-bold leading-tight">{m.label}</p>
              <p className="text-xs text-slate-500 mt-1">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Configuration Card */}
      <div className="bg-white border border-pink-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="pb-4 border-b border-pink-100">
          <h2 className="text-lg font-bold text-slate-900">{currentModule?.label}</h2>
          <p className="text-sm text-slate-600">{currentModule?.desc}</p>
        </div>

        {activeModule === "load_test" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Connections (Virtual Users)
              </label>
              <input
                type="number"
                min={1}
                value={virtualUsers}
                onChange={(e) => setVirtualUsers(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Duration (seconds)
              </label>
              <input
                type="number"
                min={1}
                value={durationSec}
                onChange={(e) => setDurationSec(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Pipelining
              </label>
              <input
                type="number"
                min={1}
                value={pipelining}
                onChange={(e) => setPipelining(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm bg-white"
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={running || !targetUrl.trim()}
          onClick={handleRunTest}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer"
        >
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Run {currentModule?.label}
        </button>
      </div>
    </div>
  );
}
