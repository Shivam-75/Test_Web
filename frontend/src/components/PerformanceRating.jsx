import { Zap, CheckCircle2, AlertTriangle, Clock, XCircle } from "lucide-react";

const TIERS = [
  {
    id: "excellent",
    label: "Excellent",
    range: "< 100 ms",
    desc: "Instantaneous — meets the industry gold standard for hyper-responsive APIs.",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    banner: "bg-emerald-50 border-emerald-300 text-emerald-950",
    segment: "bg-emerald-500",
    Icon: Zap,
  },
  {
    id: "good",
    label: "Good",
    range: "100 – 300 ms",
    desc: "Snappy and responsive — ideal target for standard user-facing REST APIs.",
    badge: "bg-sky-100 text-sky-800 border-sky-300",
    banner: "bg-sky-50 border-sky-300 text-sky-950",
    segment: "bg-sky-500",
    Icon: CheckCircle2,
  },
  {
    id: "acceptable",
    label: "Acceptable",
    range: "300 – 1,000 ms",
    desc: "Noticeable delay — acceptable for heavy search, reports, or auth (bcrypt).",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    banner: "bg-amber-50 border-amber-300 text-amber-950",
    segment: "bg-amber-500",
    Icon: Clock,
  },
  {
    id: "slow",
    label: "Slow",
    range: "1,000 – 2,000 ms",
    desc: "Users will clearly notice waiting — consider caching or query optimization.",
    badge: "bg-orange-100 text-orange-800 border-orange-300",
    banner: "bg-orange-50 border-orange-300 text-orange-950",
    segment: "bg-orange-500",
    Icon: AlertTriangle,
  },
  {
    id: "poor",
    label: "Poor",
    range: "> 2,000 ms",
    desc: "High lag & timeout risk — needs immediate performance investigation.",
    badge: "bg-rose-100 text-rose-800 border-rose-300",
    banner: "bg-rose-50 border-rose-300 text-rose-950",
    segment: "bg-rose-600",
    Icon: XCircle,
  },
];

export function getLatencyRating(ms, errorRate = 0) {
  const latency = Number(ms);
  let tier = TIERS[0];
  if (Number.isNaN(latency) || latency < 100) tier = TIERS[0];
  else if (latency < 300) tier = TIERS[1];
  else if (latency < 1000) tier = TIERS[2];
  else if (latency < 2000) tier = TIERS[3];
  else tier = TIERS[4];

  // Downgrade verdict if error rate is elevated
  if (errorRate > 25) return { ...TIERS[4], note: `High error rate (${errorRate}%) detected.` };
  if (errorRate > 5 && TIERS.indexOf(tier) < 3) {
    return { ...TIERS[3], note: `Elevated error rate (${errorRate}%) downgraded rating.` };
  }
  return { ...tier, note: null };
}

export function LatencyRatingBadge({ ms, errorRate = 0 }) {
  const rating = getLatencyRating(ms, errorRate);
  const Icon = rating.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${rating.badge}`}
      title={`${rating.label} (${rating.range}) — ${rating.desc}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {rating.label}
    </span>
  );
}

export function PerformanceVerdictBanner({ latencyMs, label = "p95 Latency", errorRate = 0 }) {
  const rating = getLatencyRating(latencyMs, errorRate);
  const Icon = rating.Icon;

  return (
    <div className={`rounded-2xl border p-5 shadow-xs ${rating.banner}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className={`w-12 h-12 rounded-xl text-white flex items-center justify-center shrink-0 ${rating.segment}`}>
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-extrabold tracking-tight">{rating.label}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${rating.badge}`}>
                {label}: {latencyMs} ms
              </span>
              {errorRate > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                  Error Rate: {errorRate}%
                </span>
              )}
            </div>
            <p className="text-sm mt-0.5 opacity-90">{rating.note || rating.desc}</p>
          </div>
        </div>
        <span className="text-xs font-mono font-semibold opacity-75 whitespace-nowrap">
          Target: {rating.range}
        </span>
      </div>
    </div>
  );
}
