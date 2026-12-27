import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Folder,
  FolderPlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Trash2,
  User,
  Zap,
  GitBranch,
  History,
  Layers,
  X,
  Eye,
  EyeOff,
  Send,
  Upload,
  FileText,
  FileSpreadsheet,
  LayoutDashboard,
  FlaskConical,
  UserCog,
  LogOut,
  ShieldCheck,
  Gauge,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import WorkspacePage from "./WorkspacePage";
import LoadTestPage from "./LoadTestPage";
import BulkCsvTestPage from "./BulkCsvTestPage";
import AdminPage from "./AdminPage";
import { LatencyRatingBadge } from "../components/PerformanceRating";

const METHOD_BADGE = {
  GET: "bg-emerald-100 text-emerald-700 border-emerald-300",
  POST: "bg-amber-100 text-amber-800 border-amber-300",
  PUT: "bg-sky-100 text-sky-700 border-sky-300",
  PATCH: "bg-purple-100 text-purple-700 border-purple-300",
  DELETE: "bg-rose-100 text-rose-700 border-rose-300",
};

const METHOD_SHORT = {
  GET: "GET",
  POST: "POST",
  PUT: "PUT",
  PATCH: "PAT",
  DELETE: "DEL",
};

function interpolateVars(str, vars) {
  if (typeof str !== "string") return str;
  return str.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{{${key}}}`
  );
}

function relativeTime(dateStr) {
  if (!dateStr) return "";
  const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)} days ago`;
}

function KvEditor({ rows, setRows, keyPlaceholder = "parameter", valPlaceholder = "value", allowSecret = false }) {
  const [shown, setShown] = useState({});
  const update = (idx, field, value) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  const add = () =>
    setRows((prev) => [...prev, { enabled: true, key: "", value: "", ...(allowSecret ? { secret: false } : {}) }]);
  const remove = (idx) => setRows((prev) => prev.filter((_, i) => i !== idx));

  return (
    <div className="space-y-2">
      {rows.map((row, idx) => (
        <div key={idx} className="flex items-center gap-2.5 border-b border-pink-100 pb-2">
          <input
            type="checkbox"
            checked={row.enabled !== false}
            onChange={(e) => update(idx, "enabled", e.target.checked)}
            className="accent-pink-600 w-4 h-4 shrink-0"
          />
          <input
            type="text"
            value={row.key}
            onChange={(e) => update(idx, "key", e.target.value)}
            placeholder={keyPlaceholder}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-pink-200 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:border-pink-500"
          />
          <input
            type={allowSecret && row.secret && !shown[idx] ? "password" : "text"}
            value={row.value}
            onChange={(e) => update(idx, "value", e.target.value)}
            placeholder={valPlaceholder}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-pink-200 bg-white text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none focus:border-pink-500"
          />
          {allowSecret && (
            <>
              <button
                type="button"
                onClick={() => update(idx, "secret", !row.secret)}
                className={`px-2 py-1.5 rounded-lg text-xs font-bold border ${
                  row.secret
                    ? "bg-pink-100 text-pink-700 border-pink-300"
                    : "bg-white text-slate-400 border-pink-100 hover:text-slate-700"
                }`}
                title="Toggle secret mask"
              >
                S
              </button>
              {row.secret && (
                <button
                  type="button"
                  onClick={() => setShown((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="p-1.5 text-slate-500 hover:text-pink-700"
                >
                  {shown[idx] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => remove(idx)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            title="Delete row"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-600 hover:text-pink-700 pt-1"
      >
        <Plus className="w-4 h-4" /> Add row
      </button>
    </div>
  );
}

const DEFAULT_TAB = () => ({
  id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  savedRequestId: null,
  collectionId: "",
  name: "Welcome",
  method: "GET",
  url: import.meta.env.VITE_DEFAULT_TEST_URL || "",
  params: [{ enabled: true, key: "", value: "" }],
  headers: [
    { enabled: true, key: "Accept", value: "application/json" },
    { enabled: true, key: "Content-Type", value: "application/json" },
  ],
  authType: "none",
  authToken: "",
  authUsername: "",
  authPassword: "",
  apiKeyName: "x-api-key",
  bodyMode: "json",
  bodyText: "",
  formDataRows: [
    { enabled: true, type: "file", key: "file", value: "", fileName: "", mimeType: "", size: 0, dataBase64: "" },
  ],
  assertions: [
    { type: "status_equals", target: "", expected: "200" },
    { type: "response_time_lt", target: "", expected: "2000" },
  ],
  result: null,
  error: "",
});

export default function ApiTesterPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState("api"); // api | workspace | dashboard | history | settings | admin

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const [tabs, setTabs] = useState([DEFAULT_TAB()]);
  const [activeTabId, setActiveTabId] = useState(tabs[0].id);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const updateTab = (patch) =>
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, ...patch } : t)));

  // Navigation & resizable pane sizes
  const [leftTab, setLeftTab] = useState("collections");
  const [reqTab, setReqTab] = useState("query");
  const [resTab, setResTab] = useState("response");
  const [viewRaw, setViewRaw] = useState(false);

  const [sidebarWidth, setSidebarWidth] = useState(290);
  const [requestHeight, setRequestHeight] = useState(240);

  const startDrag = (mode) => (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startSidebar = sidebarWidth;
    const startReqH = requestHeight;

    document.body.style.cursor = mode === "request" ? "row-resize" : "col-resize";
    document.body.style.userSelect = "none";

    const onMove = (ev) => {
      if (mode === "sidebar") {
        setSidebarWidth(Math.min(520, Math.max(220, startSidebar + (ev.clientX - startX))));
      } else if (mode === "request") {
        setRequestHeight(Math.min(560, Math.max(130, startReqH + (ev.clientY - startY))));
      }
    };

    const onUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // MongoDB state
  const [collections, setCollections] = useState(api.getCached("/collections")?.collections || []);
  const [expandedCols, setExpandedCols] = useState({});
  const [environments, setEnvironments] = useState(api.getCached("/environments")?.environments || []);
  const [activeEnvId, setActiveEnvId] = useState("");
  const [envDraftVars, setEnvDraftVars] = useState([
    { enabled: true, key: "baseUrl", value: "http://localhost:5001", secret: false },
  ]);
  const [filterText, setFilterText] = useState("");
  const [loadingLeft, setLoadingLeft] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");

  const activeEnv = environments.find((e) => e._id === activeEnvId);

  useEffect(() => {
    if (activeEnv) {
      setEnvDraftVars(
        activeEnv.variables?.length
          ? activeEnv.variables
          : [{ enabled: true, key: "", value: "", secret: false }]
      );
    }
  }, [activeEnvId, activeEnv?._id]);

  const envMap = useMemo(() => {
    const m = {};
    for (const v of envDraftVars) {
      if (v.enabled !== false && v.key?.trim()) m[v.key.trim()] = v.value ?? "";
    }
    return m;
  }, [envDraftVars]);

  const loadSidebar = useCallback(async () => {
    setLoadingLeft(true);
    try {
      const [colRes, envRes] = await Promise.all([
        api.get("/collections"),
        api.get("/environments"),
      ]);
      const cols = colRes.collections || [];
      setCollections(cols);
      setExpandedCols((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const init = {};
        cols.forEach((c) => (init[c._id] = true));
        return init;
      });
      const envs = envRes.environments || [];
      setEnvironments(envs);
      if (!activeEnvId && envs.length > 0) setActiveEnvId(envs[0]._id);
    } catch {
      // ignore if offline
    } finally {
      setLoadingLeft(false);
    }
  }, [activeEnvId]);

  useEffect(() => {
    loadSidebar();
  }, []);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2400);
  };

  const addNewTab = () => {
    const nt = DEFAULT_TAB();
    nt.name = "New Request";
    setTabs((prev) => [...prev, nt]);
    setActiveTabId(nt.id);
  };

  const closeTab = (id, e) => {
    e.stopPropagation();
    if (tabs.length === 1) return;
    const remaining = tabs.filter((t) => t.id !== id);
    setTabs(remaining);
    if (activeTabId === id) setActiveTabId(remaining[remaining.length - 1].id);
  };

  const openSavedRequest = (req) => {
    const existing = tabs.find((t) => t.savedRequestId === req._id);
    if (existing) return setActiveTabId(existing.id);

    const nt = {
      ...DEFAULT_TAB(),
      savedRequestId: req._id,
      collectionId: req.collectionId,
      name: req.name,
      method: req.method || "GET",
      url: req.url || "",
      params: req.params?.length ? req.params : [{ enabled: true, key: "", value: "" }],
      headers: req.headers?.length ? req.headers : [{ enabled: true, key: "Accept", value: "application/json" }],
      authType: req.auth?.type || "none",
      bodyMode: req.body?.mode || "json",
      bodyText: req.body?.content || "",
      assertions: req.assertions?.length ? req.assertions : [],
    };
    setTabs((prev) => [...prev, nt]);
    setActiveTabId(nt.id);
  };

  const handleSend = async () => {
    setSending(true);
    updateTab({ error: "" });
    try {
      const resolvedUrl = interpolateVars(activeTab.url.trim(), envMap);
      const authConfig =
        activeTab.authType === "bearer"
          ? { token: interpolateVars(activeTab.authToken, envMap) }
          : activeTab.authType === "basic"
          ? { username: activeTab.authUsername, password: activeTab.authPassword }
          : activeTab.authType === "apikey"
          ? { key: activeTab.apiKeyName, value: interpolateVars(activeTab.authToken, envMap), addTo: "header" }
          : {};

      const res = await api.post("/requests/send", {
        requestName: activeTab.name,
        method: activeTab.method,
        url: resolvedUrl,
        params: activeTab.params.map((p) => ({
          ...p,
          key: interpolateVars(p.key, envMap),
          value: interpolateVars(p.value, envMap),
        })),
        headers: activeTab.headers.map((h) => ({
          ...h,
          key: interpolateVars(h.key, envMap),
          value: interpolateVars(h.value, envMap),
        })),
        auth: { type: activeTab.authType, config: authConfig },
        body: {
          mode: ["GET", "HEAD"].includes(activeTab.method) ? "none" : activeTab.bodyMode,
          content: interpolateVars(activeTab.bodyText, envMap),
          ...(activeTab.bodyMode === "form-data"
            ? {
                formData: (activeTab.formDataRows || []).map((row) => ({
                  ...row,
                  key: interpolateVars(row.key, envMap),
                  value: row.type === "text" ? interpolateVars(row.value, envMap) : row.value,
                })),
              }
            : {}),
        },
        assertions: activeTab.assertions,
      });

      updateTab({ result: res.result, error: "" });
      setResTab("response");
      loadSidebar();
    } catch (err) {
      updateTab({ error: err.message });
    } finally {
      setSending(false);
    }
  };

  const handleCreateCollection = async () => {
    const name = window.prompt("New collection name (e.g. User, Orders, Payments):");
    if (!name?.trim()) return;
    const res = await api.post("/collections", { name: name.trim() });
    setExpandedCols((p) => ({ ...p, [res.collection._id]: true }));
    flash(`Collection "${name.trim()}" created`);
    loadSidebar();
  };

  const handleAddFolder = async (colId, e) => {
    e.stopPropagation();
    const name = window.prompt("New folder name:");
    if (!name?.trim()) return;
    await api.post(`/collections/${colId}/folders`, { name: name.trim() });
    flash(`Folder "${name.trim()}" added`);
    loadSidebar();
  };

  const handleSaveRequest = async () => {
    setSaving(true);
    try {
      let colId = activeTab.collectionId || collections[0]?._id;
      if (!colId) {
        const colName = window.prompt("Collection name to save into:", "My APIs");
        if (!colName?.trim()) return;
        const created = await api.post("/collections", { name: colName.trim() });
        colId = created.collection._id;
      }
      const reqName = window.prompt("Request name:", activeTab.name);
      if (!reqName?.trim()) return;

      const payload = {
        collectionId: colId,
        name: reqName.trim(),
        method: activeTab.method,
        url: activeTab.url,
        params: activeTab.params,
        headers: activeTab.headers,
        auth: { type: activeTab.authType, config: {} },
        body: { mode: activeTab.bodyMode, content: activeTab.bodyText },
        assertions: activeTab.assertions,
      };

      if (activeTab.savedRequestId) {
        await api.patch(`/requests/${activeTab.savedRequestId}`, payload);
        updateTab({ name: reqName.trim(), collectionId: colId });
        flash("Request updated");
      } else {
        const res = await api.post("/requests", payload);
        updateTab({ savedRequestId: res.request._id, name: reqName.trim(), collectionId: colId });
        flash("Request saved");
      }
      loadSidebar();
    } catch (err) {
      updateTab({ error: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateEnv = async () => {
    const name = window.prompt("Environment name (e.g. Development, Production):");
    if (!name?.trim()) return;
    const res = await api.post("/environments", {
      name: name.trim(),
      variables: envDraftVars.filter((v) => v.key?.trim()),
    });
    setActiveEnvId(res.environment._id);
    flash(`Environment "${name.trim()}" created`);
    loadSidebar();
  };

  const handleSaveEnv = async () => {
    if (!activeEnvId) return handleCreateEnv();
    await api.patch(`/environments/${activeEnvId}`, {
      variables: envDraftVars.filter((v) => v.key?.trim()),
    });
    flash("Environment saved");
    loadSidebar();
  };

  const formattedBody = useMemo(() => {
    const raw = activeTab.result?.response?.body || "";
    if (!raw) return "";
    if (!viewRaw && activeTab.result?.response?.isJson) {
      try {
        return JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        return raw;
      }
    }
    return raw;
  }, [activeTab.result, viewRaw]);

  const resHeaders = Object.entries(activeTab.result?.response?.headersRedacted || {});
  const cookiesList = (() => {
    const val = activeTab.result?.response?.headersRedacted?.["set-cookie"];
    if (!val) return [];
    return Array.isArray(val) ? val : [String(val)];
  })();
  const activeHeaderCount = activeTab.headers.filter((h) => h.enabled !== false && h.key.trim()).length;

  const filteredCols = collections.filter(
    (c) =>
      c.name.toLowerCase().includes(filterText.toLowerCase()) ||
      (c.requests || []).some((r) => r.name.toLowerCase().includes(filterText.toLowerCase()))
  );

  const handleCopy = async () => {
    if (!formattedBody) return;
    await navigator.clipboard.writeText(formattedBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handleExport = () => {
    if (!activeTab.result) return;
    const blob = new Blob([JSON.stringify(activeTab.result, null, 2)], { type: "application/json" });
    const dl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dl;
    a.download = `api-response-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(dl);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-pink-50 text-slate-900">
      {/* FULL-HEIGHT BODY WITH ALL TOOLS IN LEFT ICON RAIL (NO TOP NAVBAR!) */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* 1. UNIFIED LEFT ICON RAIL */}
        <div className="w-13 shrink-0 bg-pink-100/90 border-r border-pink-200 flex flex-col items-center justify-between py-3">
          <div className="flex flex-col items-center gap-2.5 text-slate-600">
            <div className="w-8 h-8 rounded-lg bg-pink-600 text-white flex items-center justify-center shadow-sm mb-1" title="WebTest 360">
              <ShieldCheck className="w-4 h-4" />
            </div>

            <button
              type="button"
              onClick={() => setActiveView("api")}
              title="API Studio"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeView === "api" ? "bg-pink-600 text-white shadow-sm" : "hover:bg-pink-200/70 hover:text-pink-800"
              }`}
            >
              <Zap className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveView("loadtest")}
              title="Autocannon Load Test"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeView === "loadtest" ? "bg-pink-600 text-white shadow-sm" : "hover:bg-pink-200/70 hover:text-pink-800"
              }`}
            >
              <Gauge className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveView("bulkcsv")}
              title="CSV Bulk & Rate-Limit Test"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeView === "bulkcsv" ? "bg-pink-600 text-white shadow-sm" : "hover:bg-pink-200/70 hover:text-pink-800"
              }`}
            >
              <FileSpreadsheet className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveView("workspace")}
              title="HTTP / SSL / Security Checks"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                activeView === "workspace" ? "bg-pink-600 text-white shadow-sm" : "hover:bg-pink-200/70 hover:text-pink-800"
              }`}
            >
              <FlaskConical className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-2.5 text-slate-600">
            {user?.role === "admin" && (
              <button
                type="button"
                onClick={() => setActiveView("admin")}
                title="Admin Panel"
                className={`p-2 rounded-xl cursor-pointer ${
                  activeView === "admin" ? "bg-pink-600 text-white shadow-sm" : "hover:bg-pink-200/70"
                }`}
              >
                <Settings className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="p-2 rounded-xl hover:bg-rose-100 hover:text-rose-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* EMBEDDED VIEWS OR API STUDIO */}
        {activeView !== "api" ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-pink-50 w-full">
            {activeView === "loadtest" && <LoadTestPage />}
            {activeView === "bulkcsv" && <BulkCsvTestPage />}
            {activeView === "workspace" && <WorkspacePage />}
            {activeView === "admin" && user?.role === "admin" && <AdminPage />}
          </div>
        ) : (
        <>

        {/* 2. LEFT SIDEBAR (Resizable) */}
        <aside
          style={{ width: `${sidebarWidth}px` }}
          className="shrink-0 bg-white flex flex-col min-h-0"
        >
          <div className="px-4 py-3 flex items-center justify-between text-xs font-extrabold tracking-wider text-pink-700 uppercase">
            <span>Thunder Client</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCreateCollection}
                className="p-1.5 rounded-lg text-slate-500 hover:text-pink-700 hover:bg-pink-50"
                title="New Collection"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={loadSidebar}
                className="p-1.5 rounded-lg text-slate-500 hover:text-pink-700 hover:bg-pink-50"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loadingLeft ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          <div className="px-3.5 pb-3">
            <button
              type="button"
              onClick={addNewTab}
              className="w-full py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              + New Request
            </button>
          </div>

          {/* Sidebar Tabs */}
          <div className="grid grid-cols-2 border-y border-pink-200 bg-pink-50/70 text-sm font-semibold">
            {[
              { id: "collections", label: "Collections" },
              { id: "env", label: "Env" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`py-2.5 border-b-2 transition-colors ${
                  leftTab === t.id
                    ? "border-pink-600 text-pink-700 bg-white"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {leftTab === "collections" && (
              <>
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter collections..."
                  className="w-full px-3.5 py-2 rounded-xl bg-pink-50 border border-pink-200 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-pink-500"
                />

                {filteredCols.length === 0 ? (
                  <div className="text-center py-8 space-y-3">
                    <p className="text-sm text-slate-500">No collections yet.</p>
                    <button
                      type="button"
                      onClick={handleCreateCollection}
                      className="px-4 py-2 rounded-xl bg-pink-100 hover:bg-pink-200 text-sm font-semibold text-pink-800"
                    >
                      + New Collection
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {filteredCols.map((col) => {
                      const open = expandedCols[col._id] !== false;
                      return (
                        <div key={col._id} className="rounded-xl border border-pink-100 bg-pink-50/40 overflow-hidden">
                          <div
                            onClick={() => setExpandedCols((p) => ({ ...p, [col._id]: !open }))}
                            className="group flex items-center justify-between px-2.5 py-2 hover:bg-pink-100/70 cursor-pointer text-sm text-slate-800"
                          >
                            <span className="flex items-center gap-1.5 truncate font-semibold">
                              {open ? (
                                <ChevronDown className="w-4 h-4 text-pink-600" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-pink-600" />
                              )}
                              {col.name}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleAddFolder(col._id, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-pink-700"
                              title="Add folder"
                            >
                              <FolderPlus className="w-4 h-4" />
                            </button>
                          </div>

                          {open && (
                            <div className="pl-3 pr-2 pb-2 space-y-1">
                              {(col.folders || []).map((f) => (
                                <div key={f._id} className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-600">
                                  <Folder className="w-4 h-4 text-pink-500" />
                                  {f.name}
                                </div>
                              ))}
                              {(col.requests || []).map((r) => (
                                <button
                                  key={r._id}
                                  type="button"
                                  onClick={() => openSavedRequest(r)}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg hover:bg-pink-100 transition-colors ${
                                    activeTab.savedRequestId === r._id ? "bg-pink-100 border border-pink-300" : ""
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold border ${
                                        METHOD_BADGE[r.method] || METHOD_BADGE.GET
                                      }`}
                                    >
                                      {METHOD_SHORT[r.method] || r.method}
                                    </span>
                                    <span className="text-sm font-medium text-slate-800 truncate">
                                      {r.name}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-500 pl-0.5 mt-0.5">
                                    {relativeTime(r.updatedAt || r.createdAt)}
                                  </p>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {leftTab === "env" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <select
                    value={activeEnvId}
                    onChange={(e) => setActiveEnvId(e.target.value)}
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-pink-50 border border-pink-200 text-sm font-semibold text-slate-800"
                  >
                    <option value="">Default Env</option>
                    {environments.map((e) => (
                      <option key={e._id} value={e._id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateEnv}
                    className="p-2 rounded-lg bg-pink-100 hover:bg-pink-200 text-pink-700"
                    title="New Env"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <KvEditor
                  rows={envDraftVars}
                  setRows={setEnvDraftVars}
                  keyPlaceholder="key"
                  valPlaceholder="value"
                  allowSecret
                />
                <button
                  type="button"
                  onClick={handleSaveEnv}
                  className="w-full py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold"
                >
                  Save Environment
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Left Sidebar Resize Handle */}
        <div
          onMouseDown={startDrag("sidebar")}
          title="Drag to resize sidebar"
          className="w-1.5 shrink-0 bg-pink-200/70 hover:bg-pink-500 active:bg-pink-600 cursor-col-resize transition-colors"
        />

        {/* 3. MAIN REQUEST + RESPONSE PANE (Full remaining width!) */}
        <main className="flex-1 min-w-0 flex flex-col bg-pink-50/60">
          {/* Open Tabs Bar */}
          <div className="h-11 shrink-0 bg-pink-100/70 border-b border-pink-200 flex items-center overflow-x-auto">
            {tabs.map((t) => (
              <div
                key={t.id}
                onClick={() => setActiveTabId(t.id)}
                className={`h-full px-4 flex items-center gap-2 text-sm border-r border-pink-200 cursor-pointer shrink-0 ${
                  t.id === activeTab.id
                    ? "bg-white text-slate-900 font-semibold border-t-2 border-t-pink-600"
                    : "text-slate-600 hover:bg-pink-100"
                }`}
              >
                <span className="text-xs font-extrabold text-pink-600">TC</span>
                <span className="max-w-[160px] truncate">{t.name}</span>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => closeTab(t.id, e)}
                    className="p-0.5 text-slate-400 hover:text-slate-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={addNewTab}
              className="px-3 h-full text-slate-500 hover:text-pink-700"
              title="New tab"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* URL Bar */}
          <div className="p-4 bg-white border-b border-pink-200 flex items-center gap-3">
            <div className="flex-1 min-w-0 flex items-center rounded-xl border border-pink-300 bg-pink-50/40 overflow-hidden focus-within:border-pink-600">
              <select
                value={activeTab.method}
                onChange={(e) => updateTab({ method: e.target.value })}
                className="px-4 py-2.5 bg-pink-100 text-sm font-extrabold text-pink-700 border-r border-pink-200 outline-none"
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={activeTab.url}
                onChange={(e) => updateTab({ url: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
                placeholder="http://localhost:5001/api/health or {{baseUrl}}/users"
                className="flex-1 min-w-0 px-4 py-2.5 bg-transparent text-sm font-mono text-slate-900 placeholder:text-slate-400 outline-none"
              />
            </div>

            <button
              type="button"
              disabled={sending}
              onClick={handleSend}
              className="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRequest}
              className="px-4 py-2.5 rounded-xl bg-pink-100 hover:bg-pink-200 border border-pink-300 text-pink-800 text-sm font-semibold inline-flex items-center gap-1.5"
              title="Save request"
            >
              <Save className="w-4 h-4" /> Save
            </button>
          </div>

          {activeTab.error && (
            <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-sm font-medium">
              {activeTab.error}
            </div>
          )}

          {/* Request Tabs */}
          <div className="px-4 flex items-center gap-6 bg-white border-b border-pink-200 text-sm overflow-x-auto">
            {[
              { id: "query", label: "Query" },
              { id: "headers", label: "Headers", badge: activeHeaderCount },
              { id: "auth", label: "Auth" },
              { id: "body", label: "Body" },
              { id: "tests", label: "Tests", badge: activeTab.assertions.length },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setReqTab(t.id)}
                className={`py-3 border-b-2 whitespace-nowrap inline-flex items-center gap-2 font-medium ${
                  reqTab === t.id
                    ? "border-pink-600 text-pink-700 font-semibold"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
                {t.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 text-xs font-bold">
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Request Tab Content (Resizable height) */}
          <div
            style={{ height: `${requestHeight}px` }}
            className="p-5 shrink-0 overflow-y-auto bg-white"
          >
            {reqTab === "query" && (
              <>
                <p className="text-sm font-semibold text-slate-700 mb-3">Query Parameters</p>
                <KvEditor
                  rows={activeTab.params}
                  setRows={(updater) =>
                    updateTab({
                      params: typeof updater === "function" ? updater(activeTab.params) : updater,
                    })
                  }
                />
              </>
            )}

            {reqTab === "headers" && (
              <>
                <p className="text-sm font-semibold text-slate-700 mb-3">HTTP Headers</p>
                <KvEditor
                  rows={activeTab.headers}
                  setRows={(updater) =>
                    updateTab({
                      headers: typeof updater === "function" ? updater(activeTab.headers) : updater,
                    })
                  }
                  keyPlaceholder="Header-Name"
                  valPlaceholder="value"
                />
              </>
            )}

            {reqTab === "auth" && (
              <div className="space-y-4 max-w-xl">
                <div className="flex flex-wrap gap-2">
                  {["none", "bearer", "basic", "apikey"].map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => updateTab({ authType: type })}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold border capitalize ${
                        activeTab.authType === type
                          ? "bg-pink-600 text-white border-pink-600"
                          : "bg-pink-50 text-slate-700 border-pink-200 hover:bg-pink-100"
                      }`}
                    >
                      {type === "none" ? "No Auth" : type}
                    </button>
                  ))}
                </div>
                {activeTab.authType === "bearer" && (
                  <input
                    type="password"
                    value={activeTab.authToken}
                    onChange={(e) => updateTab({ authToken: e.target.value })}
                    placeholder="Enter Bearer token (redacted in logs)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-pink-200 text-sm font-mono"
                  />
                )}
                {activeTab.authType === "basic" && (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={activeTab.authUsername}
                      onChange={(e) => updateTab({ authUsername: e.target.value })}
                      placeholder="Username"
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-pink-200 text-sm font-mono"
                    />
                    <input
                      type="password"
                      value={activeTab.authPassword}
                      onChange={(e) => updateTab({ authPassword: e.target.value })}
                      placeholder="Password"
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-pink-200 text-sm font-mono"
                    />
                  </div>
                )}
                {activeTab.authType === "apikey" && (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={activeTab.apiKeyName}
                      onChange={(e) => updateTab({ apiKeyName: e.target.value })}
                      placeholder="x-api-key"
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-pink-200 text-sm font-mono"
                    />
                    <input
                      type="password"
                      value={activeTab.authToken}
                      onChange={(e) => updateTab({ authToken: e.target.value })}
                      placeholder="API key value"
                      className="px-3.5 py-2.5 rounded-xl bg-white border border-pink-200 text-sm font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {reqTab === "body" && (
              <div className="space-y-3 h-full flex flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  {["none", "json", "raw", "urlencoded", "form-data"].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateTab({ bodyMode: mode })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border uppercase cursor-pointer ${
                        activeTab.bodyMode === mode
                          ? "bg-pink-600 border-pink-600 text-white shadow-xs"
                          : "border-pink-200 text-slate-600 bg-white hover:bg-pink-50"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                  {activeTab.bodyMode === "form-data" && (
                    <span className="text-xs text-slate-500 ml-1">
                      (PDF, Photo, Document ya Text fields upload karein)
                    </span>
                  )}
                </div>

                {activeTab.bodyMode === "form-data" ? (
                  <div className="space-y-2.5">
                    {(activeTab.formDataRows || []).map((row, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 border-b border-pink-100 pb-2"
                      >
                        <input
                          type="checkbox"
                          checked={row.enabled !== false}
                          onChange={(e) =>
                            updateTab({
                              formDataRows: (activeTab.formDataRows || []).map((r, i) =>
                                i === idx ? { ...r, enabled: e.target.checked } : r
                              ),
                            })
                          }
                          className="accent-pink-600 w-4 h-4 shrink-0"
                        />
                        <input
                          type="text"
                          value={row.key}
                          onChange={(e) =>
                            updateTab({
                              formDataRows: (activeTab.formDataRows || []).map((r, i) =>
                                i === idx ? { ...r, key: e.target.value } : r
                              ),
                            })
                          }
                          placeholder="field name (e.g. file / photo)"
                          className="w-44 px-3 py-2 rounded-lg border border-pink-200 bg-white text-sm font-mono text-slate-900"
                        />
                        <select
                          value={row.type || "text"}
                          onChange={(e) =>
                            updateTab({
                              formDataRows: (activeTab.formDataRows || []).map((r, i) =>
                                i === idx ? { ...r, type: e.target.value } : r
                              ),
                            })
                          }
                          className="px-2.5 py-2 rounded-lg border border-pink-200 bg-pink-50 text-xs font-bold text-pink-700"
                        >
                          <option value="file">File</option>
                          <option value="text">Text</option>
                        </select>

                        {row.type === "file" ? (
                          <div className="flex-1 min-w-0 flex items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-pink-100 hover:bg-pink-200 border border-pink-300 text-pink-800 text-xs font-semibold cursor-pointer shrink-0">
                              <Upload className="w-3.5 h-3.5" />
                              Choose File
                              <input
                                type="file"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    updateTab({
                                      formDataRows: (activeTab.formDataRows || []).map((r, i) =>
                                        i === idx
                                          ? {
                                              ...r,
                                              fileName: file.name,
                                              mimeType: file.type || "application/octet-stream",
                                              size: file.size,
                                              dataBase64: String(reader.result || ""),
                                            }
                                          : r
                                      ),
                                    });
                                  };
                                  reader.readAsDataURL(file);
                                }}
                              />
                            </label>
                            {row.fileName ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono truncate">
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                {row.fileName} ({(row.size / 1024).toFixed(1)} KB)
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">No file selected</span>
                            )}
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={row.value || ""}
                            onChange={(e) =>
                              updateTab({
                                formDataRows: (activeTab.formDataRows || []).map((r, i) =>
                                  i === idx ? { ...r, value: e.target.value } : r
                                ),
                              })
                            }
                            placeholder="value"
                            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-pink-200 bg-white text-sm font-mono text-slate-900"
                          />
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateTab({
                              formDataRows: (activeTab.formDataRows || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateTab({
                          formDataRows: [
                            ...(activeTab.formDataRows || []),
                            { enabled: true, type: "text", key: "", value: "", fileName: "", mimeType: "", size: 0, dataBase64: "" },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-600 hover:text-pink-700"
                    >
                      <Plus className="w-4 h-4" /> Add Field / File
                    </button>
                  </div>
                ) : activeTab.bodyMode !== "none" ? (
                  <textarea
                    value={activeTab.bodyText}
                    onChange={(e) => updateTab({ bodyText: e.target.value })}
                    placeholder='{\n  "key": "value"\n}'
                    className="flex-1 w-full p-3.5 rounded-xl bg-pink-50/50 border border-pink-200 font-mono text-sm text-slate-900 outline-none focus:border-pink-500 resize-none"
                  />
                ) : null}
              </div>
            )}

            {reqTab === "tests" && (
              <div className="space-y-2.5 max-w-3xl">
                {activeTab.assertions.map((a, idx) => (
                  <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                    <select
                      value={a.type}
                      onChange={(e) =>
                        updateTab({
                          assertions: activeTab.assertions.map((x, i) =>
                            i === idx ? { ...x, type: e.target.value } : x
                          ),
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-white border border-pink-200 text-sm"
                    >
                      <option value="status_equals">Response Code equal to</option>
                      <option value="response_time_lt">Response Time &lt;= (ms)</option>
                      <option value="header_exists">Header exists</option>
                      <option value="body_contains">Body contains</option>
                      <option value="json_path_equals">JSON path equals</option>
                    </select>
                    {(a.type === "header_exists" || a.type === "json_path_equals") && (
                      <input
                        type="text"
                        value={a.target}
                        onChange={(e) =>
                          updateTab({
                            assertions: activeTab.assertions.map((x, i) =>
                              i === idx ? { ...x, target: e.target.value } : x
                            ),
                          })
                        }
                        placeholder="content-type"
                        className="w-40 px-3 py-2 rounded-lg bg-white border border-pink-200 text-sm font-mono"
                      />
                    )}
                    <input
                      type="text"
                      value={a.expected}
                      onChange={(e) =>
                        updateTab({
                          assertions: activeTab.assertions.map((x, i) =>
                            i === idx ? { ...x, expected: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="expected"
                      className="flex-1 min-w-[100px] px-3 py-2 rounded-lg bg-white border border-pink-200 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateTab({
                          assertions: activeTab.assertions.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateTab({
                      assertions: [
                        ...activeTab.assertions,
                        { type: "status_equals", target: "", expected: "200" },
                      ],
                    })
                  }
                  className="text-sm font-semibold text-pink-600 hover:underline inline-flex items-center gap-1 pt-1"
                >
                  <Plus className="w-4 h-4" /> Add assertion
                </button>
              </div>
            )}
          </div>

          {/* Request / Response Vertical Resize Handle */}
          <div
            onMouseDown={startDrag("request")}
            title="Drag to resize Request / Response height"
            className="h-1.5 shrink-0 bg-pink-200/70 hover:bg-pink-500 active:bg-pink-600 cursor-row-resize transition-colors"
          />

          {/* RESPONSE STATUS META BAR */}
          <div className="px-5 py-3 border-b border-pink-200 flex flex-wrap items-center justify-between gap-3 text-sm bg-pink-100/60">
            <div className="flex items-center gap-6 font-medium">
              <span className="text-slate-700">
                Status:{" "}
                <span
                  className={`font-bold ${
                    activeTab.result
                      ? activeTab.result.response.statusCode < 400
                        ? "text-emerald-700"
                        : "text-rose-700"
                      : "text-slate-400"
                  }`}
                >
                  {activeTab.result
                    ? `${activeTab.result.response.statusCode} ${activeTab.result.response.statusMessage}`
                    : "—"}
                </span>
              </span>
              <span className="text-slate-700">
                Size:{" "}
                <span className="text-pink-700 font-bold">
                  {activeTab.result ? `${activeTab.result.response.bytes} Bytes` : "—"}
                </span>
              </span>
              <span className="text-slate-700">
                Time:{" "}
                <span className="text-pink-700 font-bold">
                  {activeTab.result ? `${activeTab.result.response.durationMs} ms` : "—"}
                </span>
              </span>
              {activeTab.result && (
                <LatencyRatingBadge
                  ms={activeTab.result.response.durationMs}
                  errorRate={activeTab.result.response.statusCode >= 400 ? 100 : 0}
                />
              )}
            </div>
            {activeTab.result && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewRaw((v) => !v)}
                  className="px-3 py-1 rounded-lg bg-white border border-pink-200 text-xs font-semibold text-slate-700 hover:bg-pink-50"
                >
                  {viewRaw ? "Pretty JSON" : "Raw"}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="p-1.5 rounded-lg bg-white border border-pink-200 text-slate-700 hover:bg-pink-50"
                  title="Copy"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="p-1.5 rounded-lg bg-white border border-pink-200 text-slate-700 hover:bg-pink-50"
                  title="Export JSON"
                >
                  <Download className="w-4 h-4" />
                </button>
                {copied && <span className="text-xs font-bold text-emerald-700">Copied!</span>}
              </div>
            )}
          </div>

          {/* RESPONSE TABS */}
          <div className="px-5 flex items-center gap-6 border-b border-pink-200 bg-white text-sm">
            {[
              { id: "response", label: "Response" },
              { id: "headers", label: "Headers", badge: resHeaders.length },
              { id: "cookies", label: "Cookies", badge: cookiesList.length },
              { id: "results", label: "Test Results", badge: activeTab.result?.assertions?.length || 0 },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setResTab(t.id)}
                className={`py-2.5 border-b-2 inline-flex items-center gap-2 font-medium ${
                  resTab === t.id
                    ? "border-pink-600 text-pink-700 font-semibold"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {t.label}
                {t.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 text-xs font-bold">
                    {t.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* RESPONSE VIEWER BODY */}
          <div className="flex-1 overflow-auto p-5 bg-white">
            {!activeTab.result ? (
              <div className="h-full flex items-center justify-center text-slate-500 text-base">
                Click{" "}
                <span className="mx-2 px-3 py-1 rounded-lg bg-pink-600 text-white text-sm font-bold">
                  Send
                </span>{" "}
                to test this endpoint.
              </div>
            ) : resTab === "response" ? (
              <div className="rounded-xl bg-slate-900 text-slate-100 p-4 font-mono text-sm overflow-x-auto">
                {formattedBody.split("\n").map((line, i) => (
                  <div key={i} className="flex gap-4 leading-6">
                    <span className="w-8 text-right text-slate-500 select-none shrink-0">
                      {i + 1}
                    </span>
                    <span className="whitespace-pre-wrap break-all text-pink-100">{line}</span>
                  </div>
                ))}
              </div>
            ) : resTab === "headers" ? (
              <div className="space-y-2 max-w-4xl">
                {resHeaders.map(([k, v]) => (
                  <div key={k} className="flex gap-4 border-b border-pink-100 pb-2 text-sm">
                    <span className="text-pink-700 font-semibold font-mono w-56 shrink-0 truncate">
                      {k}
                    </span>
                    <span className="text-slate-800 font-mono break-all">{String(v)}</span>
                  </div>
                ))}
              </div>
            ) : resTab === "cookies" ? (
              cookiesList.length === 0 ? (
                <p className="text-slate-500 text-sm">No Set-Cookie headers returned.</p>
              ) : (
                cookiesList.map((c, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-pink-50 border border-pink-200 mb-2 font-mono text-sm break-all">
                    {c}
                  </div>
                ))
              )
            ) : (
              <div className="space-y-2.5 max-w-3xl">
                {(activeTab.result.assertions || []).length === 0 ? (
                  <p className="text-slate-500 text-sm">No test assertions configured.</p>
                ) : (
                  activeTab.result.assertions.map((a, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm ${
                        a.passed
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : "bg-rose-50 border-rose-200 text-rose-900"
                      }`}
                    >
                      <span className="font-medium">
                        {a.type.replace(/_/g, " ")} {a.target ? `(${a.target})` : ""} →{" "}
                        <strong className="font-mono">{a.expected}</strong>
                        <span className="ml-3 text-xs opacity-75 font-mono">
                          (actual: {a.actual})
                        </span>
                      </span>
                      <span
                        className={`px-3.5 py-1 rounded-lg font-bold text-xs uppercase ${
                          a.passed ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
                        }`}
                      >
                        {a.passed ? "Pass" : "Fail"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </main>
        </>
        )}
      </div>

      {/* BOTTOM STATUS BAR */}
      <footer className="h-8 shrink-0 bg-pink-100 border-t border-pink-200 px-4 flex items-center justify-between text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1 font-medium">
            <GitBranch className="w-3.5 h-3.5 text-pink-600" /> main
          </span>
          <span>Current Env: <strong>{activeEnv?.name || "Default"}</strong></span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-emerald-700 font-semibold">● API Ready</span>
          <span>WebTest 360</span>
        </div>
      </footer>
    </div>
  );
}
