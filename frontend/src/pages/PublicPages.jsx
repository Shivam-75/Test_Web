import { Link } from "react-router-dom";
import { ShieldCheck, ArrowLeft } from "lucide-react";

function PublicShell({ title, subtitle, children }) {
  return (
    <div className="app-pink hero-glow min-h-screen bg-pink-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-pink-100/90 backdrop-blur border-b border-pink-200">
        <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-pink-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <span className="font-bold tracking-tight text-slate-900">
              WebTest <span className="font-light italic text-pink-600">360</span>
            </span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link to="/features" className="text-slate-700 hover:text-pink-700 font-medium">
              Features
            </Link>
            <Link
              to="/login"
              className="px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white font-semibold"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>
      <main className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>
        <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-600 mt-2">{subtitle}</p>}
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}

export function FeaturesPage() {
  const modules = [
    ["Website Performance & Load Testing", "Response-time checks, uptime checks, bounded virtual-user load profiles, p50/p90/p95/p99 latency, and emergency stop."],
    ["API Testing Studio", "GET, POST, PUT, PATCH, DELETE requests with headers, query params, JSON body, assertions, and saved collections."],
    ["Safe Security Assessment", "HTTPS availability, TLS expiry & trust checks, security headers, cookie flags, CORS review, and remediation guidance."],
    ["Browser & Compatibility Checks", "Page availability, title & viewport meta inspection, and same-origin internal link health checks."],
    ["DNS & SSL Diagnostics", "A, AAAA, CNAME, MX, TXT, and NS record resolution with timing and TLS certificate inspection."],
    ["Reports, History & Admin Controls", "Side-by-side run comparison, CSV/JSON/HTML redacted report exports, RBAC, and global execution limits."],
  ];
  return (
    <PublicShell
      title="Platform Features"
      subtitle="Everything needed for authorized website and API quality & security testing."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {modules.map(([t, d]) => (
          <div key={t} className="bg-white border border-red-200 rounded-2xl p-6 shadow-xs">
            <h2 className="font-bold text-lg text-slate-900">{t}</h2>
            <p className="text-sm text-slate-600 mt-2">{d}</p>
          </div>
        ))}
      </div>
    </PublicShell>
  );
}

export function LegalPage({ type }) {
  const content = {
    terms: {
      title: "Terms of Service",
      body: "By using WebTest 360, you agree to test only websites, domains, and APIs that you own or have explicit written authorization to assess. Automated scans highlight potential misconfigurations and do not replace formal penetration testing.",
    },
    privacy: {
      title: "Privacy Policy",
      body: "WebTest 360 stores account details, project metadata, and test results. Sensitive headers, authorization tokens, cookies, and passwords are automatically redacted from logs, findings, and exported reports.",
    },
    aup: {
      title: "Acceptable Use Policy",
      body: "Prohibited activities include testing unauthorized third-party targets, credential stuffing, distributed denial-of-service traffic generation, malware deployment, and attempting to bypass SSRF or rate-limit controls.",
    },
  }[type];

  return (
    <PublicShell title={content.title}>
      <div className="bg-white border border-red-200 rounded-2xl p-8 text-slate-700 leading-relaxed space-y-4">
        <p>{content.body}</p>
        <p className="text-sm text-slate-500">
          All security-sensitive actions — including target verification and test execution — are
          recorded in the platform audit log.
        </p>
      </div>
    </PublicShell>
  );
}
