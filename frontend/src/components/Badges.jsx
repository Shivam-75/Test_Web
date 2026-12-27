import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

const SEVERITY_MAP = {
  critical: {
    label: "Critical",
    classes: "bg-pink-100 text-pink-800 border-pink-300",
    Icon: AlertOctagon,
  },
  high: {
    label: "High",
    classes: "bg-orange-50 text-orange-700 border-orange-200",
    Icon: ShieldAlert,
  },
  medium: {
    label: "Medium",
    classes: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: AlertTriangle,
  },
  low: {
    label: "Low",
    classes: "bg-yellow-50 text-yellow-700 border-yellow-200",
    Icon: Info,
  },
  informational: {
    label: "Info",
    classes: "bg-blue-50 text-blue-700 border-blue-200",
    Icon: Info,
  },
};

const STATUS_MAP = {
  completed: {
    label: "Completed",
    classes: "bg-green-50 text-green-700 border-green-200",
    Icon: CheckCircle2,
  },
  verified: {
    label: "Verified",
    classes: "bg-green-50 text-green-700 border-green-200",
    Icon: ShieldCheck,
  },
  running: {
    label: "Running",
    classes: "bg-pink-100 text-pink-700 border-pink-300",
    Icon: Loader2,
    spin: true,
  },
  queued: {
    label: "Queued",
    classes: "bg-slate-100 text-slate-600 border-slate-200",
    Icon: Clock,
  },
  pending: {
    label: "Pending",
    classes: "bg-amber-50 text-amber-700 border-amber-200",
    Icon: Clock,
  },
  failed: {
    label: "Failed",
    classes: "bg-rose-100 text-rose-700 border-rose-300",
    Icon: XCircle,
  },
  cancelled: {
    label: "Cancelled",
    classes: "bg-slate-100 text-slate-600 border-slate-300",
    Icon: XCircle,
  },
  timed_out: {
    label: "Timed Out",
    classes: "bg-orange-50 text-orange-700 border-orange-200",
    Icon: Clock,
  },
};

export function SeverityBadge({ severity }) {
  const cfg = SEVERITY_MAP[String(severity).toLowerCase()] || SEVERITY_MAP.informational;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}

export function StatusBadge({ status }) {
  const cfg = STATUS_MAP[String(status).toLowerCase()] || STATUS_MAP.queued;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className={`w-3.5 h-3.5 ${cfg.spin ? "animate-spin" : ""}`} />
      {cfg.label}
    </span>
  );
}
