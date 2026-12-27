import { useState } from "react";
import {
  FileSpreadsheet,
  Upload,
  Play,
  Download,
  Loader2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { api } from "../api/client";

function parseCsv(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line) => {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = values[idx] ?? "";
    });
    return obj;
  });
}

function maskPasswordFields(obj) {
  const out = { ...obj };
  for (const k of Object.keys(out)) {
    if (/password|token|secret/i.test(k)) out[k] = "••••••";
  }
  return out;
}

export default function BulkCsvTestPage() {
  const [url, setUrl] = useState(
    import.meta.env.VITE_DEFAULT_TEST_URL
      ? import.meta.env.VITE_DEFAULT_TEST_URL.replace(/\/api\/health$/, "/api/auth/register")
      : ""
  );
  const [method, setMethod] = useState("POST");
  const [delayMs, setDelayMs] = useState(50);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState(null);
  const [resultFilter, setResultFilter] = useState("all"); // all | pass | fail | 429

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setReport(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsv(reader.result);
      if (parsed.length === 0) {
        setError("CSV file khali hai ya format galat hai (header row + data rows chahiye).");
      }
      setRows(parsed);
    };
    reader.readAsText(file);
  };

  const downloadSample = () => {
    const lines = ["name,email,password"];
    for (let i = 1; i <= 15; i++) {
      lines.push(`Test User ${i},testuser${Date.now()}_${i}@example.com,Pass@12345`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = "sample-users.csv";
    a.click();
    URL.revokeObjectURL(dlUrl);
  };

  const handleRun = async () => {
    if (!url.trim()) return setError("Target URL dalein.");
    if (rows.length === 0) return setError("Pehle ek valid CSV file upload karein.");
    setError("");
    setRunning(true);
    setReport(null);
    try {
      const res = await api.post("/requests/bulk-csv", {
        url: url.trim(),
        method,
        delayMs: Number(delayMs) || 0,
        rows,
      });
      setReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink-600 text-white flex items-center justify-center shadow-sm">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">CSV Bulk Test &amp; Rate-Limit Checker</h1>
            <p className="text-sm text-slate-600">
              CSV upload karke ek URL par multiple requests bhejein aur check karein{" "}
              <code className="font-semibold text-pink-700">429 Too Many Requests</code> lag raha hai ya nahi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={downloadSample}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-pink-100 border border-pink-300 text-pink-800 text-sm font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" />
          Sample CSV Download
        </button>
      </div>

      {/* Config Card */}
      <div className="bg-white border border-pink-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-7">
            <label className="block text-xs font-bold uppercase text-pink-700 mb-1">
              Target Endpoint URL
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="http://localhost:5001/api/auth/register"
              className="w-full px-4 py-2.5 rounded-xl border border-pink-300 bg-pink-50/40 text-sm font-mono text-slate-900"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold uppercase text-pink-700 mb-1">Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 bg-white text-sm font-semibold"
            >
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="PATCH">PATCH</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-bold uppercase text-pink-700 mb-1">
              Delay between req (ms)
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              value={delayMs}
              onChange={(e) => setDelayMs(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>
        </div>

        {/* CSV Upload Drop Area */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-pink-50 border border-dashed border-pink-300">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold cursor-pointer shadow-xs">
              <Upload className="w-4 h-4" />
              CSV File Upload Karein
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <span className="text-sm text-slate-700">
              {fileName ? (
                <>
                  <strong>{fileName}</strong> — {rows.length} row(s) loaded
                </>
              ) : (
                "Koi CSV select nahi hui (max 200 rows per test)"
              )}
            </span>
          </div>

          <button
            type="button"
            disabled={running || rows.length === 0}
            onClick={handleRun}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm cursor-pointer"
          >
            {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? "Testing CSV Rows..." : `Start Test (${rows.length} req)`}
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Verdict Banner */}
      {report?.summary && (
        <div
          className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            report.summary.rateLimitDetected
              ? "bg-emerald-50 border-emerald-300 text-emerald-950"
              : "bg-amber-50 border-amber-300 text-amber-950"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl text-white flex items-center justify-center shrink-0 ${
                report.summary.rateLimitDetected ? "bg-emerald-600" : "bg-amber-500"
              }`}
            >
              {report.summary.rateLimitDetected ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <AlertTriangle className="w-6 h-6" />
              )}
            </div>
            <div>
              <h2 className="text-xl font-extrabold">
                {report.summary.rateLimitDetected
                  ? `Rate Limit ACTIVE! (429 Detected at Request #${report.summary.first429At})`
                  : "Rate Limit NOT Detected (No 429 Returned)"}
              </h2>
              <p className="text-sm mt-0.5 opacity-90">
                {report.summary.rateLimitDetected
                  ? `Server ne ${report.summary.rateLimitedCount} request(s) ko 429 Too Many Requests se block kiya.`
                  : "Is endpoint par rate-limiting middleware (jaise express-rate-limit) lagana recommended hai."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-bold shrink-0">
            <span className="px-3 py-1.5 rounded-lg bg-white border border-black/10">
              Total: {report.summary.total}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200">
              2xx: {report.summary.succeeded}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-200">
              429: {report.summary.rateLimitedCount}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
              Other/Err: {report.summary.failed}
            </span>
          </div>
        </div>
      )}

      {/* Results Table with Pass / Fail badges & Filter */}
      {report?.results && (() => {
        const filteredRows = report.results.filter((r) => {
          const isPass = r.statusCode >= 200 && r.statusCode < 300;
          if (resultFilter === "pass") return isPass;
          if (resultFilter === "fail") return !isPass && !r.rateLimited;
          if (resultFilter === "429") return r.rateLimited;
          return true;
        });

        return (
          <div className="bg-white border border-pink-200 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-pink-50/70 border-b border-pink-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-800">
                Per-Row Test Results ({filteredRows.length})
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                {[
                  { id: "all", label: `All (${report.summary.total})`, active: "bg-pink-600 text-white border-pink-600" },
                  { id: "pass", label: `PASS (${report.summary.succeeded})`, active: "bg-emerald-600 text-white border-emerald-600" },
                  { id: "fail", label: `FAIL (${report.summary.failed})`, active: "bg-rose-600 text-white border-rose-600" },
                  { id: "429", label: `429 (${report.summary.rateLimitedCount})`, active: "bg-amber-500 text-white border-amber-500" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setResultFilter(f.id)}
                    className={`px-3 py-1 rounded-full border cursor-pointer transition-colors ${
                      resultFilter === f.id
                        ? f.active
                        : "bg-white text-slate-600 border-pink-200 hover:bg-pink-100"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-pink-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left">#</th>
                    <th className="px-4 py-3 text-left">Result</th>
                    <th className="px-4 py-3 text-left">CSV Row Data (Secrets Masked)</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">Response Snippet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                        Is filter mein koi row nahi hai.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((r) => {
                      const isPass = r.statusCode >= 200 && r.statusCode < 300;
                      return (
                        <tr
                          key={r.index}
                          className={
                            r.rateLimited
                              ? "bg-amber-50/70"
                              : isPass
                              ? "bg-emerald-50/30"
                              : "bg-rose-50/50"
                          }
                        >
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">{r.index}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {r.rateLimited ? (
                              <span className="px-3 py-1 rounded-md text-xs font-extrabold uppercase bg-amber-500 text-white">
                                429
                              </span>
                            ) : isPass ? (
                              <span className="px-3 py-1 rounded-md text-xs font-extrabold uppercase bg-emerald-600 text-white">
                                PASS
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-md text-xs font-extrabold uppercase bg-rose-600 text-white">
                                FAIL
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-800 max-w-xs truncate">
                            {JSON.stringify(maskPasswordFields(r.data))}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                r.rateLimited
                                  ? "bg-amber-100 text-amber-800 border-amber-300"
                                  : isPass
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-rose-100 text-rose-800 border-rose-300"
                              }`}
                            >
                              {r.rateLimited ? "429 Too Many Requests" : `${r.statusCode} ${r.statusText}`}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">{r.durationMs} ms</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 max-w-sm truncate">
                            {r.snippet || "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
