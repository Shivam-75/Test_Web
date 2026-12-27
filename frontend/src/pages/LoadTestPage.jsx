import { useState, useEffect, useCallback } from "react";
import { Gauge, Play, StopCircle, Loader2, AlertTriangle } from "lucide-react";
import { api } from "../api/client";
import { PerformanceVerdictBanner } from "../components/PerformanceRating";
import AutocannonOutputTable from "../components/AutocannonOutputTable";

export default function LoadTestPage() {
  const [url, setUrl] = useState(import.meta.env.VITE_DEFAULT_TEST_URL || "");
  const [connections, setConnections] = useState(10);
  const [duration, setDuration] = useState(10);
  const [pipelining, setPipelining] = useState(1);
  const [workers, setWorkers] = useState(0);
  const [timeout, setTimeoutSec] = useState(10);
  const [method, setMethod] = useState("GET");
  const [jsonOutput, setJsonOutput] = useState(false);
  const [forever, setForever] = useState(false);

  const [activeRunId, setActiveRunId] = useState(null);
  const [runData, setRunData] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  const pollRun = useCallback(async (runId) => {
    try {
      const res = await api.get(`/test-runs/${runId}`);
      const run = res.testRun;
      setRunData(run);
      if (!["queued", "running"].includes(run.status)) {
        setRunning(false);
        setActiveRunId(null);
      }
    } catch (err) {
      setError(err.message);
      setRunning(false);
      setActiveRunId(null);
    }
  }, []);

  useEffect(() => {
    if (!activeRunId || !running) return;
    const timer = setInterval(() => pollRun(activeRunId), 1200);
    return () => clearInterval(timer);
  }, [activeRunId, running, pollRun]);

  const handleStart = async (e) => {
    e.preventDefault();
    if (!url.trim()) return setError("Please enter a valid target URL.");
    setError("");
    setRunData(null);
    setRunning(true);
    try {
      const res = await api.post("/test-runs", {
        targetUrl: url.trim(),
        module: "load_test",
        configuration: {
          connections: Number(connections),
          virtualUsers: Number(connections),
          durationSec: Number(duration),
          pipelining: Number(pipelining),
          workers: Number(workers),
          timeout: Number(timeout),
          method,
          forever,
        },
        authorizationConfirmed: true,
      });
      setActiveRunId(res.testRun._id);
      setRunData(res.testRun);
    } catch (err) {
      setError(err.message);
      setRunning(false);
    }
  };

  const handleStop = async () => {
    if (!activeRunId) return;
    await api.post(`/test-runs/${activeRunId}/cancel`);
    setRunning(false);
    pollRun(activeRunId);
  };

  const summary = runData?.summary;

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink-600 text-white flex items-center justify-center shadow-sm">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Autocannon Load Tester</h1>
            <p className="text-sm text-slate-600">
              HTTP/1.1 benchmarking powered by npm <code className="font-semibold text-pink-700">autocannon</code>
            </p>
          </div>
        </div>
      </div>

      {/* Config Form */}
      <form
        onSubmit={handleStart}
        className="bg-white border border-pink-200 rounded-2xl p-5 shadow-xs space-y-4"
      >
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-pink-700 mb-1.5">
            Target URL
          </label>
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://localhost:5001/api/health"
            className="w-full px-4 py-3 rounded-xl border border-pink-300 bg-pink-50/40 text-sm font-mono text-slate-900 focus:border-pink-600"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ek Saath Users (-c)
            </label>
            <input
              type="number"
              min={1}
              value={connections}
              onChange={(e) => setConnections(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ek Conn me Req (-p)
            </label>
            <input
              type="number"
              min={1}
              value={pipelining}
              onChange={(e) => setPipelining(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kitne Sec Chalana (-d)
            </label>
            <input
              type="number"
              min={1}
              disabled={forever}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              CPU Workers (-w)
            </label>
            <input
              type="number"
              min={0}
              value={workers}
              onChange={(e) => setWorkers(e.target.value)}
              placeholder="0 = main"
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Wait Timeout Sec (-t)
            </label>
            <input
              type="number"
              min={1}
              value={timeout}
              onChange={(e) => setTimeoutSec(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Request Type (-m)
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm bg-white"
            >
              {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={jsonOutput}
              onChange={(e) => setJsonOutput(e.target.checked)}
              className="accent-pink-600 w-4 h-4"
            />
            <span className="font-medium">JSON Data Dikhao (<code className="text-pink-700">-j</code>)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={forever}
              onChange={(e) => setForever(e.target.checked)}
              className="accent-pink-600 w-4 h-4"
            />
            <span className="font-medium">Lagatar Chalao (<code className="text-pink-700">-f</code>) — Stop button se rukega</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!running ? (
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold text-sm shadow-sm cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Run Autocannon Test
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-sm cursor-pointer"
            >
              <StopCircle className="w-4 h-4" />
              Stop Test
            </button>
          )}
          {running && (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-pink-700">
              <Loader2 className="w-4 h-4 animate-spin" />
              Running {connections} connections for {duration}s against {url}...
            </span>
          )}
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {runData?.errorSummary && (
        <div className="p-4 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm">
          {runData.errorSummary}
        </div>
      )}

      {/* Results: Autocannon Output Table FIRST, then Direct Verdict Comparison BELOW */}
      {summary?.totalRequests !== undefined && (
        <div className="space-y-4">
          <AutocannonOutputTable summary={summary} />

          <PerformanceVerdictBanner
            latencyMs={summary.latencyTable?.p97_5 ?? summary.p95LatencyMs ?? summary.avgLatencyMs}
            label="97.5% Latency"
            errorRate={summary.errorRate || 0}
          />

          {jsonOutput && (
            <div className="rounded-2xl bg-slate-900 text-pink-100 p-5 font-mono text-xs overflow-x-auto">
              <p className="text-sky-300 font-semibold mb-2">JSON Output (--json)</p>
              <pre>{JSON.stringify(summary, null, 2)}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
