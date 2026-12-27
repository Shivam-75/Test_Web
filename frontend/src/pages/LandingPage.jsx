import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Activity,
  Terminal,
  Globe,
  FileBarChart2,
  Lock,
  Monitor,
  Code2,
  Sparkles,
  Gauge,
  CheckCircle2,
  ArrowRight,
  Cpu,
} from "lucide-react";

const HERO_STRIP = [
  { icon: Gauge, label: "Load &", sub: "Performance" },
  { icon: Code2, label: "API", sub: "Testing" },
  { icon: ShieldCheck, label: "Security", sub: "Assessment" },
  { icon: Lock, label: "SSL / TLS", sub: "Certificates" },
  { icon: Globe, label: "HTTP", sub: "Diagnostics" },
];

const FEATURES = [
  {
    icon: Activity,
    title: "Performance & Load Testing",
    desc: "Run availability checks and bounded virtual-user load tests with p50/p90/p95/p99 latency and emergency stop.",
  },
  {
    icon: Terminal,
    title: "API Testing Studio",
    desc: "Execute GET/POST/PUT/PATCH/DELETE requests against authorized targets with assertions and saved collections.",
  },
  {
    icon: ShieldCheck,
    title: "Safe Security Assessment",
    desc: "Passive HTTPS, TLS expiry, security headers, cookie flags, and CORS checks with remediation guidance.",
  },
  {
    icon: Globe,
    title: "Browser & DNS Diagnostics",
    desc: "Inspect DNS records, SSL chains, viewport tags, page titles, and internal link health in one place.",
  },
  {
    icon: Lock,
    title: "Ownership & SSRF Safeguards",
    desc: "DNS/IP validation, redirect revalidation, secret redaction, RBAC, and full audit logging on every action.",
  },
  {
    icon: FileBarChart2,
    title: "Redacted Reports & History",
    desc: "Compare runs side by side and export clean CSV, JSON, or printable HTML reports with sensitive data stripped.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-pink-50 text-slate-900 overflow-x-hidden">
      {/* Header — cohesive soft pink navbar */}
      <header className="sticky top-0 z-30 bg-pink-100/90 backdrop-blur-md border-b border-pink-200">
        <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-pink-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="leading-none">
              <span className="font-extrabold text-lg tracking-tight text-slate-900">WebTest</span>
              <span className="font-light italic text-lg text-pink-600 ml-1">360</span>
            </div>
          </Link>

          <nav className="flex items-center gap-5">
            <Link
              to="/features"
              className="hidden sm:inline text-sm font-medium text-slate-700 hover:text-pink-700 transition-colors"
            >
              Features
            </Link>
            <Link
              to="/login"
              className="text-sm font-semibold text-slate-700 hover:text-pink-700 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-pink-600 hover:bg-pink-700 text-white shadow-sm transition-all"
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section — matching reference layout in Pink */}
      <section className="hero-glow border-b border-pink-200">
        <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight leading-[1.08] text-slate-900">
                We Test Websites
                <span className="block mt-1">
                  That <span className="text-pink-600">Build Security</span>
                </span>
              </h1>
              <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                Unified Web Testing, API Validation &amp; Security Assessment solutions crafted to
                verify performance, detect risks, and ship reliably.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold text-sm shadow-md shadow-pink-200 transition-all"
              >
                Start Free Workspace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-pink-100 border border-pink-300 text-pink-800 font-semibold text-sm transition-colors"
              >
                Open Dashboard
              </Link>
            </div>

            {/* 5-Icon Capability Strip with vertical dividers */}
            <div className="grid grid-cols-5 divide-x divide-pink-300/70 pt-2 max-w-xl">
              {HERO_STRIP.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex flex-col items-center text-center px-2 group"
                  >
                    <Icon className="w-6 h-6 text-pink-600 group-hover:text-pink-700 transition-colors mb-2 stroke-[1.6]" />
                    <span className="text-[11px] font-semibold text-slate-800 leading-tight">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      {item.sub}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom Glowing Pill Banner */}
            <div className="inline-flex items-center gap-4 px-5 py-3.5 rounded-full bg-white/85 border border-pink-300 shadow-sm shadow-pink-200/70">
              <div className="w-10 h-10 rounded-full bg-pink-600 flex items-center justify-center shadow-md shadow-pink-300 shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="text-sm leading-snug">
                <p className="font-semibold text-slate-900">Modern Testing. Powerful Security.</p>
                <p className="font-semibold text-pink-600">Results That Matter.</p>
              </div>
            </div>
          </div>

          {/* Right Column — Layered Device Mockups (Desktop Monitor + Laptop + Phone) */}
          <div className="lg:col-span-6 relative pt-2 pb-16 lg:pb-12">
            {/* Soft pink halo behind devices */}
            <div className="absolute -inset-6 bg-pink-400/20 blur-3xl rounded-full pointer-events-none" />

            {/* Desktop Monitor */}
            <div className="relative z-10 ml-auto w-[92%] sm:w-[88%]">
              <div className="rounded-t-2xl border-[6px] border-slate-800 bg-white shadow-[0_25px_60px_rgba(190,24,93,0.18)] overflow-hidden">
                {/* Monitor Top Nav */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-pink-200 bg-pink-50">
                  <span className="text-[11px] font-bold text-slate-900">WebTest 360</span>
                  <div className="hidden sm:flex items-center gap-3 text-[10px] text-slate-500">
                    <span className="text-pink-600 font-semibold border-b border-pink-500 pb-0.5">
                      Dashboard
                    </span>
                    <span>Targets</span>
                    <span>API</span>
                    <span>Security</span>
                    <span>Reports</span>
                  </div>
                </div>

                {/* Monitor Inner Hero */}
                <div className="relative p-5 sm:p-6 min-h-[245px] bg-[radial-gradient(circle_at_85%_80%,rgba(236,72,153,0.32),rgba(251,207,232,0.55)_40%,#ffffff_78%)] flex items-center justify-between gap-4">
                  <div className="max-w-[56%] space-y-2.5 z-10">
                    <h3 className="text-base sm:text-lg font-extrabold leading-tight text-slate-900">
                      Testing Digital Systems That{" "}
                      <span className="text-pink-600">Drive Results</span>
                    </h3>
                    <p className="text-[10px] text-slate-600 leading-relaxed">
                      Real-time SSRF-safe diagnostics, latency metrics, passive security headers,
                      and automated audit logs.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="px-3 py-1 rounded-md bg-pink-600 text-[10px] font-semibold text-white shadow-sm">
                        Run Scan
                      </span>
                      <span className="px-3 py-1 rounded-md bg-white border border-pink-300 text-[10px] font-semibold text-pink-700">
                        View Report
                      </span>
                    </div>
                  </div>

                  {/* Floating Mini Cards inside monitor */}
                  <div className="w-[42%] grid grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-white/90 border border-pink-200 shadow-xs">
                      <Code2 className="w-4 h-4 text-pink-600 mb-1" />
                      <p className="text-[9px] text-slate-500">API Checks</p>
                      <p className="text-xs font-bold text-slate-900">200 OK</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/90 border border-pink-200 shadow-xs">
                      <ShieldCheck className="w-4 h-4 text-pink-600 mb-1" />
                      <p className="text-[9px] text-slate-500">Score</p>
                      <p className="text-xs font-bold text-slate-900">94/100</p>
                    </div>
                    <div className="col-span-2 p-2.5 rounded-lg bg-white/90 border border-pink-200 shadow-xs">
                      <div className="flex items-center justify-between text-[9px] text-slate-600 mb-1">
                        <span>p95 Latency</span>
                        <span className="text-pink-600 font-bold">142 ms</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-pink-100 overflow-hidden">
                        <div className="h-full w-3/4 bg-gradient-to-r from-pink-600 to-pink-400 rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Monitor Chin + Stand */}
              <div className="h-4 rounded-b-2xl bg-gradient-to-b from-slate-200 to-slate-300" />
              <div className="w-16 h-6 mx-auto bg-gradient-to-b from-slate-300 to-slate-400" />
              <div className="w-32 h-2 mx-auto rounded-full bg-gradient-to-b from-slate-300 to-slate-400 shadow-md" />
            </div>

            {/* Overlapping Laptop (Front-Left) */}
            <div className="absolute left-0 bottom-0 z-20 w-[56%] sm:w-[54%]">
              <div className="rounded-t-xl border-[4px] border-slate-800 bg-pink-50 p-3 shadow-[0_20px_45px_rgba(190,24,93,0.2)]">
                <p className="text-[10px] font-bold text-center text-slate-900 mb-2">Our Modules</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { icon: Gauge, label: "Load Test" },
                    { icon: Terminal, label: "API Suite" },
                    { icon: Cpu, label: "Security" },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <div
                        key={m.label}
                        className="rounded-lg border border-pink-200 bg-white p-2 text-center shadow-xs"
                      >
                        <Icon className="w-3.5 h-3.5 text-pink-600 mx-auto mb-1" />
                        <p className="text-[8px] font-semibold text-slate-800">{m.label}</p>
                        <p className="text-[7px] text-slate-500 mt-0.5 leading-tight">
                          Verified &amp; safe
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="h-2.5 -mx-2 rounded-b-lg bg-gradient-to-b from-slate-300 to-slate-400" />
            </div>

            {/* Overlapping Mobile Phone (Front-Right) */}
            <div className="absolute right-0 -bottom-2 z-20 w-[29%] sm:w-[27%]">
              <div className="rounded-[20px] border-[4px] border-slate-800 bg-white p-3 shadow-[0_20px_45px_rgba(190,24,93,0.22)]">
                <div className="w-8 h-1 rounded-full bg-slate-300 mx-auto mb-2.5" />
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-slate-900 leading-tight">
                    Responsive.
                    <br />
                    Reliable.
                  </p>
                  <p className="text-[10px] font-bold text-pink-600 leading-tight">
                    Results Driven.
                  </p>
                  <p className="text-[8px] text-slate-500 leading-tight pt-1">
                    Monitor targets and findings on any device.
                  </p>
                </div>
                <div className="mt-3 py-1 rounded-md bg-pink-600 text-center text-[8px] font-bold text-white shadow-sm">
                  Let&apos;s Test
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-widest text-pink-600 mb-2">
            Core Capabilities
          </p>
          <h2 className="text-3xl font-extrabold text-slate-900">
            Built for Developers, QA &amp; <span className="text-pink-600">Security Teams</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="bg-white border border-pink-200 hover:border-pink-400 rounded-2xl p-6 shadow-xs hover:shadow-md hover:shadow-pink-100 transition-all"
              >
                <div className="w-11 h-11 rounded-xl bg-pink-100 border border-pink-200 text-pink-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-lg text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Trust strip */}
        <div className="mt-14 flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-pink-600" />
            Verified targets only
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-pink-600" />
            SSRF &amp; redirect protection
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-pink-600" />
            Secret-redacted reports
          </span>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-pink-200 bg-pink-100/70">
        <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600">
          <p>© {new Date().getFullYear()} WebTest 360 — Free Authorized Testing Platform.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/terms" className="hover:text-pink-700 font-medium">
              Terms of Service
            </Link>
            <Link to="/privacy" className="hover:text-pink-700 font-medium">
              Privacy Policy
            </Link>
            <Link to="/acceptable-use" className="hover:text-pink-700 font-medium">
              Acceptable Use
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
