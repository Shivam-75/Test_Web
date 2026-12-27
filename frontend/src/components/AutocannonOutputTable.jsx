function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${Math.round(n)} B`;
}

function formatCount(count) {
  const n = Number(count) || 0;
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

export default function AutocannonOutputTable({ summary }) {
  if (!summary) return null;

  const lat = summary.latencyTable || {
    p2_5: 0,
    p50: summary.medianLatencyMs ?? 0,
    p97_5: summary.p95LatencyMs ?? 0,
    p99: summary.p99LatencyMs ?? 0,
    average: summary.avgLatencyMs ?? 0,
    stddev: 0,
    max: summary.maxLatencyMs ?? 0,
  };

  const req = summary.reqSecTable || {
    p1: 0,
    p2_5: 0,
    p50: summary.rps ?? 0,
    p97_5: summary.rps ?? 0,
    average: summary.rps ?? 0,
    stddev: 0,
    min: 0,
    total: summary.totalRequests ?? 0,
  };

  const bytes = summary.bytesSecTable || {
    p1: 0,
    p2_5: 0,
    p50: (summary.throughputKBps ?? 0) * 1024,
    p97_5: (summary.throughputKBps ?? 0) * 1024,
    average: (summary.throughputKBps ?? 0) * 1024,
    stddev: 0,
    min: 0,
    total: summary.totalBytes ?? 0,
  };

  const samples = summary.samples ?? Math.round(summary.actualDurationSec || summary.configuredDurationSec || 0);
  const totalBytes = bytes.total || summary.totalBytes || 0;
  const durationSec = summary.actualDurationSec ?? summary.configuredDurationSec ?? 0;

  return (
    <div className="rounded-2xl bg-[#071833] border border-[#1d3e6f] p-5 sm:p-6 font-mono text-xs sm:text-sm text-slate-100 shadow-lg space-y-5 overflow-x-auto">
      {/* Table 1: Latency */}
      <table className="w-full min-w-[600px] border-collapse">
        <thead>
          <tr className="text-sky-300">
            {["Stat", "2.5%", "50%", "97.5%", "99%", "Avg", "Stdev", "Max"].map((h) => (
              <th
                key={h}
                className="border border-[#2b528c] px-3 py-2 text-left font-normal"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-[#2b528c] px-3 py-2 text-amber-300 font-semibold">
              Latency
            </td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.p2_5} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.p50} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.p97_5} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.p99} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.average} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.stddev} ms</td>
            <td className="border border-[#2b528c] px-3 py-2">{lat.max} ms</td>
          </tr>
        </tbody>
      </table>

      {/* Table 2: Req/Sec & Bytes/Sec */}
      <table className="w-full min-w-[600px] border-collapse">
        <thead>
          <tr className="text-sky-300">
            {["Stat", "1%", "2.5%", "50%", "97.5%", "Avg", "Stdev", "Min"].map((h) => (
              <th
                key={h}
                className="border border-[#2b528c] px-3 py-2 text-left font-normal"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-[#2b528c] px-3 py-2 text-amber-300 font-semibold">
              Req/Sec
            </td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.p1)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.p2_5)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.p50)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.p97_5)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.average)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{req.stddev}</td>
            <td className="border border-[#2b528c] px-3 py-2">{Math.round(req.min)}</td>
          </tr>
          <tr>
            <td className="border border-[#2b528c] px-3 py-2 text-amber-300 font-semibold">
              Bytes/Sec
            </td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.p1)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.p2_5)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.p50)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.p97_5)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.average)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.stddev)}</td>
            <td className="border border-[#2b528c] px-3 py-2">{formatBytes(bytes.min)}</td>
          </tr>
        </tbody>
      </table>

      {/* Summary Footer matching official Autocannon CLI output */}
      <div className="space-y-1 text-slate-200 pt-1">
        <p className="text-slate-300">Req/Bytes counts sampled once per second.</p>
        <p className="text-slate-300"># of samples: {samples}</p>
        <p className="pt-2 font-semibold text-white">
          {formatCount(req.total)} requests in {durationSec}s, {formatBytes(totalBytes)} read
        </p>
        {(summary.non2xx > 0 || summary.networkErrors > 0 || summary.timeouts > 0) && (
          <p className="text-rose-300 text-xs">
            {summary.non2xx > 0 ? `${summary.non2xx} non-2xx responses  ` : ""}
            {summary.networkErrors > 0 ? `${summary.networkErrors} errors  ` : ""}
            {summary.timeouts > 0 ? `${summary.timeouts} timeouts` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
