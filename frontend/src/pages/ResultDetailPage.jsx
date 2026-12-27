import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  StopCircle,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { api } from "../api/client";
import { SeverityBadge, StatusBadge } from "../components/Badges";
import { PerformanceVerdictBanner, LatencyRatingBadge } from "../components/PerformanceRating";
import AutocannonOutputTable from "../components/AutocannonOutputTable";

function MetricPill({ label, tone = "emerald" }) {
  const styles = {
    emerald: "bg-emerald-100 text-emerald-800 border-emerald-300",
    sky: "bg-sky-100 text-sky-800 border-sky-300",
    amber: "bg-amber-100 text-amber-800 border-amber-300",
    rose: "bg-rose-100 text-rose-800 border-rose-300",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${styles[tone] || styles.emerald}`}>
      {label}
    </span>
  );
}

function getRpsRating(rps) {
  const n = Number(rps) || 0;
  if (n >= 100) return { label: "Excellent", tone: "emerald" };
  if (n >= 30) return { label: "Good", tone: "sky" };
  if (n >= 10) return { label: "Acceptable", tone: "amber" };
  return { label: "Low", tone: "rose" };
}

function getErrorRating(errRate) {
  const n = Number(errRate) || 0;
  if (n === 0) return { label: "Excellent", tone: "emerald" };
  if (n <= 1) return { label: "Good", tone: "sky" };
  if (n <= 5) return { label: "Acceptable", tone: "amber" };
  return { label: "Poor", tone: "rose" };
}

export default function ResultDetailPage() {
  const { runId } = useParams();
  const cached = api.getCached(`/test-runs/${runId}`);
  const [data, setData] = useState(cached);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api
      .get(`/test-runs/${runId}`)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [runId]);

  useEffect(() => {
    load();
  }, [load]);

  // Poll while queued or running
  useEffect(() => {
    const status = data?.testRun?.status;
    if (status === "queued" || status === "running") {
      const timer = setInterval(load, 2000);
      return () => clearInterval(timer);
    }
  }, [data?.testRun?.status, load]);

  const handleCancel = async () => {
    await api.post(`/test-runs/${runId}/cancel`);
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-red-600" />
        Loading test result...
      </div>
    );
  }

  if (!data?.testRun) {
    return (
      <div className="p-6 bg-red-100 border border-red-200 rounded-2xl text-red-800">
        {error || "Test run not found."}
      </div>
    );
  }

  const { testRun } = data;
  const issues = Array.isArray(testRun.summary?.issues) ? testRun.summary.issues : [];
  const isActive = ["queued", "running"].includes(testRun.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Test History
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 capitalize">
              {testRun.module.replace("_", " ")} Result
            </h1>
            <StatusBadge status={testRun.status} />
          </div>
          <p className="text-sm text-slate-600 mt-1 font-mono">
            {testRun.targetUrl || testRun.targetId?.targetUrl}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isActive && (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold"
            >
              <StopCircle className="w-4 h-4" />
              Emergency Stop
            </button>
          )}
          <button
            type="button"
            onClick={load}
            className="p-2 rounded-xl bg-white border border-pink-200 hover:bg-pink-100 text-slate-700"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-100 border border-red-200 text-red-800 text-sm">
          {error}
        </div>
      )}

      {testRun.errorSummary && (
        <div className="p-4 rounded-xl bg-red-100 border border-red-300 text-red-800 text-sm flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Execution Error</p>
            <p className="text-xs mt-0.5">{testRun.errorSummary}</p>
          </div>
        </div>
      )}

      {/* Performance Verdict Banner (compared against industry benchmarks) */}
      {testRun.module === "load_test" && testRun.summary?.p95LatencyMs !== undefined && (
        <PerformanceVerdictBanner
          latencyMs={testRun.summary.p95LatencyMs}
          label="p95 Latency"
          errorRate={testRun.summary.errorRate || 0}
        />
      )}
      {testRun.module === "http_check" && testRun.summary?.responseTimeMs !== undefined && (
        <PerformanceVerdictBanner
          latencyMs={testRun.summary.responseTimeMs}
          label="Response Time"
          errorRate={testRun.summary.statusCode >= 400 ? 100 : 0}
        />
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-red-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Duration</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{testRun.durationMs || 0} ms</p>
        </div>
        <div className="bg-white border border-red-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Checks / Issues</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{issues.length}</p>
        </div>
        <div className="bg-white border border-red-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">
            {testRun.summary?.securityScore !== undefined ? "Security Score" : "HTTP Status"}
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {testRun.summary?.securityScore !== undefined
              ? `${testRun.summary.securityScore}/100`
              : testRun.summary?.statusCode ?? "—"}
          </p>
        </div>
        <div className="bg-white border border-red-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Started</p>
          <p className="text-sm font-semibold text-slate-900 mt-2">
            {testRun.startedAt ? new Date(testRun.startedAt).toLocaleString() : "Queued"}
          </p>
        </div>
      </div>

      {/* Dedicated Autocannon Output Tables */}
      {testRun.module === "load_test" && testRun.summary?.totalRequests !== undefined && (
        <AutocannonOutputTable summary={testRun.summary} />
      )}

      {/* Dedicated Load Test Metrics Panel */}
      {testRun.module === "load_test" && testRun.summary?.totalRequests !== undefined && (
        <div className="bg-white border border-pink-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-900">Load Test Performance Metrics</h2>
            {testRun.summary.stoppedEarly && (
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                {testRun.summary.stopReason || "Stopped early"}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Total Requests</p>
                <MetricPill label="Completed" tone="emerald" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{testRun.summary.totalRequests}</p>
            </div>

            <div className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Requests / Sec</p>
                <MetricPill {...getRpsRating(testRun.summary.rps)} />
              </div>
              <p className="text-2xl font-bold text-slate-900">{testRun.summary.rps}</p>
            </div>

            <div className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Error Rate</p>
                <MetricPill {...getErrorRating(testRun.summary.errorRate)} />
              </div>
              <p className="text-2xl font-bold text-slate-900">{testRun.summary.errorRate}%</p>
            </div>

            <div className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Throughput</p>
                <MetricPill label="Healthy" tone="sky" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{testRun.summary.throughputKBps} KB/s</p>
            </div>

            {[
              ["Avg Latency", testRun.summary.avgLatencyMs],
              ["Median (p50)", testRun.summary.medianLatencyMs],
              ["p95 Latency", testRun.summary.p95LatencyMs],
              ["p99 Latency", testRun.summary.p99LatencyMs],
            ].map(([label, ms]) => (
              <div key={label} className="p-4 rounded-xl bg-pink-50 border border-pink-200 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">{label}</p>
                  <LatencyRatingBadge ms={ms} errorRate={testRun.summary.errorRate || 0} />
                </div>
                <p className="text-2xl font-bold text-slate-900">{ms} ms</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security / Check Issues */}
      {issues.length > 0 && (
        <div className="bg-white border border-pink-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-pink-100">
            <h2 className="font-semibold text-slate-900">Detected Issues ({issues.length})</h2>
          </div>
          <div className="divide-y divide-pink-100">
            {issues.map((f, idx) => (
              <div key={idx} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={f.severity} />
                  <h3 className="font-semibold text-slate-900">{f.title}</h3>
                </div>
                <p className="text-sm text-slate-600">{f.description}</p>
                {f.evidenceRedacted && (
                  <code className="block p-2.5 rounded-lg bg-pink-50 border border-pink-100 text-xs text-slate-700 break-all">
                    Evidence: {f.evidenceRedacted}
                  </code>
                )}
                {f.remediation && (
                  <p className="text-xs text-green-800 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <strong>Remediation:</strong> {f.remediation}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Raw Redacted Summary */}
      <div className="bg-white border border-red-200 rounded-2xl p-6 shadow-xs">
        <h2 className="font-semibold text-slate-900 mb-3">
          Detailed Output &amp; Metrics (Secrets Redacted)
        </h2>
        <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs overflow-x-auto max-h-96">
          {JSON.stringify(testRun.summary || {}, null, 2)}
        </pre>
      </div>
    </div>
  );
}
