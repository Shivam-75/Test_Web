import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Plus,
  Trash2,
  Send,
  Save,
  Copy,
  Download,
  Loader2,
  Search,
  Folder,
  FolderPlus,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  Terminal,
  RefreshCw,
  Eye,
  EyeOff,
  Edit3,
} from "lucide-react";
import { api } from "../api/client";

const METHOD_COLORS = {
  GET: "bg-emerald-100 text-emerald-700 border-emerald-200",
  POST: "bg-amber-100 text-amber-700 border-amber-200",
  PUT: "bg-blue-100 text-blue-700 border-blue-200",
  PATCH: "bg-purple-100 text-purple-700 border-purple-200",
  DELETE: "bg-rose-100 text-rose-700 border-rose-200",
};

function interpolateVars(str, vars) {
  if (typeof str !== "string") return str;
  return str.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, key) =>
    vars[key] !== undefined ? String(vars[key]) : `{{${key}}}`
  );
}

function KeyValueEditor({ rows, setRows, keyPlaceholder = "parameter", valPlaceholder = "value", allowSecret = false }) {
  const [shown, setShown] = useState({});
  const updateRow = (idx, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  };
  const addRow = () =>
    setRows((prev) => [...prev, { enabled: true, key: "", value: "", ...(allowSecret ? { secret: false } : {}) }]);
  const removeRow = (idx) => setRows((prev) => prev.filter((_, i) => i !== idx));

  return (
    <div className="space-y-2">
      {rows.map((row, idx) => (
        <div key={idx} className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={row.enabled !== false}
            onChange={(e) => updateRow(idx, "enabled", e.target.checked)}
            className="accent-pink-600 w-3.5 h-3.5 shrink-0"
          />
          <input
            type="text"
            value={row.key}
            onChange={(e) => updateRow(idx, "key", e.target.value)}
            placeholder={keyPlaceholder}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white text-xs font-mono text-slate-900"
          />
          <input
            type={allowSecret && row.secret && !shown[idx] ? "password" : "text"}
            value={row.value}
            onChange={(e) => updateRow(idx, "value", e.target.value)}
            placeholder={valPlaceholder}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white text-xs font-mono text-slate-900"
          />
          {allowSecret && (
            <>
              <button
                type="button"
                onClick={() => updateRow(idx, "secret", !row.secret)}
                className={`p-1 rounded text-[10px] font-bold ${
                  row.secret ? "text-pink-700 bg-pink-100" : "text-slate-400 hover:bg-pink-50"
                }`}
                title="Toggle secret mask"
              >
                S
              </button>
              {row.secret && (
                <button
                  type="button"
                  onClick={() => setShown((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="p-1 text-slate-400 hover:text-pink-700"
                  title="Show/hide value"
                >
                  {shown[idx] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => removeRow(idx)}
            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
            title="Remove row"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={addRow}
        className="inline-flex items-center gap-1 text-xs font-semibold text-pink-600 hover:text-pink-700 pt-1"
      >
        <Plus className="w-3.5 h-3.5" /> Add row
      </button>
    </div>
  );
}

export default function ApiTesterStudio({ targets = [], selectedTargetId }) {
  const selectedTarget = targets.find((t) => t._id === selectedTargetId);

  // Left sidebar tabs
  const [leftTab, setLeftTab] = useState("collections"); // activity | collections | env
  const [filterText, setFilterText] = useState("");
  const [collections, setCollections] = useState([]);
  const [history, setHistory] = useState([]);
  const [environments, setEnvironments] = useState([]);
  const [activeEnvId, setActiveEnvId] = useState("");
  const [loadingLeft, setLoadingLeft] = useState(false);

  // Editing environment vars
  const [envDraftVars, setEnvDraftVars] = useState([
    { enabled: true, key: "baseUrl", value: "https://jsonplaceholder.typicode.com", secret: false },
  ]);

  // Active saved request metadata
  const [savedRequestId, setSavedRequestId] = useState(null);
  const [activeCollectionId, setActiveCollectionId] = useState("");
  const [requestName, setRequestName] = useState("Welcome Request");

  // Request builder
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("https://jsonplaceholder.typicode.com/todos/1");
  const [reqTab, setReqTab] = useState("query"); // query | headers | auth | body | tests
  const [queryRows, setQueryRows] = useState([{ enabled: true, key: "", value: "" }]);
  const [headerRows, setHeaderRows] = useState([
    { enabled: true, key: "Accept", value: "application/json" },
  ]);
  const [authType, setAuthType] = useState("none"); // none | bearer | basic | apikey
  const [authToken, setAuthToken] = useState("");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [apiKeyName, setApiKeyName] = useState("x-api-key");
  const [bodyMode, setBodyMode] = useState("json"); // none | json | raw | urlencoded
  const [bodyText, setBodyText] = useState("");
  const [assertions, setAssertions] = useState([
    { type: "status_equals", target: "", expected: "200" },
    { type: "response_time_lt", target: "", expected: "2000" },
  ]);

  // Response viewer
  const [resTab, setResTab] = useState("response"); // response | headers | cookies | results
  const [viewRaw, setViewRaw] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  // Sync URL suggestion when user switches target in Workspace header
  useEffect(() => {
    if (selectedTarget?.targetUrl && url.includes("jsonplaceholder")) {
      setUrl(selectedTarget.targetUrl);
    }
  }, [selectedTarget?.targetUrl]);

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
    const map = {};
    for (const v of envDraftVars) {
      if (v.enabled !== false && v.key && v.key.trim()) {
        map[v.key.trim()] = v.value ?? "";
      }
    }
    return map;
  }, [envDraftVars]);

  const loadSidebarData = useCallback(async () => {
    setLoadingLeft(true);
    try {
      const [colRes, histRes, envRes] = await Promise.all([
        api.get("/collections"),
        api.get("/history?limit=40"),
        api.get("/environments"),
      ]);
      const cols = colRes.collections || [];
      setCollections(cols);
      if (!activeCollectionId && cols.length > 0) setActiveCollectionId(cols[0]._id);

      setHistory(histRes.history || []);

      const envs = envRes.environments || [];
      setEnvironments(envs);
      if (!activeEnvId && envs.length > 0) setActiveEnvId(envs[0]._id);
    } catch {
      // silent refresh
    } finally {
      setLoadingLeft(false);
    }
  }, [activeCollectionId, activeEnvId]);

  useEffect(() => {
    loadSidebarData();
  }, []);

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 2500);
  };

  const resetNewRequest = () => {
    setSavedRequestId(null);
    setRequestName("New Request");
    setMethod("GET");
    setUrl(selectedTarget?.targetUrl || "{{baseUrl}}/todos/1");
    setQueryRows([{ enabled: true, key: "", value: "" }]);
    setHeaderRows([{ enabled: true, key: "Accept", value: "application/json" }]);
    setAuthType("none");
    setAuthToken("");
    setAuthUsername("");
    setAuthPassword("");
    setBodyMode("json");
    setBodyText("");
    setAssertions([{ type: "status_equals", target: "", expected: "200" }]);
    setResult(null);
    setError("");
  };

  // Send request through backend SSRF-safe proxy (/api/requests/send)
  const handleSend = async () => {
    setSending(true);
    setError("");
    try {
      const resolvedUrl = interpolateVars(url.trim(), envMap);
      const resolvedParams = queryRows.map((p) => ({
        ...p,
        key: interpolateVars(p.key, envMap),
        value: interpolateVars(p.value, envMap),
      }));
      const resolvedHeaders = headerRows.map((h) => ({
        ...h,
        key: interpolateVars(h.key, envMap),
        value: interpolateVars(h.value, envMap),
      }));
      const resolvedBody = {
        mode: ["GET", "HEAD"].includes(method) ? "none" : bodyMode,
        content: interpolateVars(bodyText, envMap),
      };

      const authConfig =
        authType === "bearer"
          ? { token: interpolateVars(authToken, envMap) }
          : authType === "basic"
          ? { username: authUsername, password: authPassword }
          : authType === "apikey"
          ? { key: apiKeyName, value: interpolateVars(authToken, envMap), addTo: "header" }
          : {};

      const res = await api.post("/requests/send", {
        requestName,
        method,
        url: resolvedUrl,
        params: resolvedParams,
        headers: resolvedHeaders,
        auth: { type: authType, config: authConfig },
        body: resolvedBody,
        assertions,
      });

      setResult(res.result);
      setResTab("response");
      loadSidebarData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  // Collection CRUD
  const handleCreateCollection = async () => {
    const name = window.prompt("New collection name:");
    if (!name || !name.trim()) return;
    try {
      const res = await api.post("/collections", { name: name.trim() });
      setActiveCollectionId(res.collection._id);
      flashNotice(`Collection "${name.trim()}" created.`);
      loadSidebarData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRenameCollection = async (col) => {
    const name = window.prompt("Rename collection:", col.name);
    if (!name || !name.trim() || name.trim() === col.name) return;
    await api.patch(`/collections/${col._id}`, { name: name.trim() });
    loadSidebarData();
  };

  const handleDeleteCollection = async (id) => {
    if (!window.confirm("Delete this collection and all saved requests inside it?")) return;
    await api.delete(`/collections/${id}`);
    if (activeCollectionId === id) setActiveCollectionId("");
    loadSidebarData();
  };

  const handleAddFolder = async (colId) => {
    const name = window.prompt("New folder name:");
    if (!name || !name.trim()) return;
    await api.post(`/collections/${colId}/folders`, { name: name.trim() });
    loadSidebarData();
  };

  // Save / Update Request in MongoDB
  const handleSaveRequest = async () => {
    setSaving(true);
    setError("");
    try {
      let targetColId = activeCollectionId;
      if (!targetColId) {
        const colName = window.prompt("Create a collection to save into:", "My APIs");
        if (!colName || !colName.trim()) {
          setSaving(false);
          return;
        }
        const created = await api.post("/collections", { name: colName.trim() });
        targetColId = created.collection._id;
        setActiveCollectionId(targetColId);
      }

      const name = window.prompt("Request name:", requestName);
      if (!name || !name.trim()) {
        setSaving(false);
        return;
      }

      const payload = {
        collectionId: targetColId,
        name: name.trim(),
        method,
        url,
        params: queryRows,
        headers: headerRows,
        auth: { type: authType, config: {} }, // tokens redacted server-side
        body: { mode: bodyMode, content: bodyText },
        assertions,
      };

      if (savedRequestId) {
        await api.patch(`/requests/${savedRequestId}`, payload);
        flashNotice("Request updated.");
      } else {
        const res = await api.post("/requests", payload);
        setSavedRequestId(res.request._id);
        flashNotice("Request saved to collection.");
      }
      setRequestName(name.trim());
      loadSidebarData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const loadSavedRequest = (req) => {
    setSavedRequestId(req._id);
    setActiveCollectionId(req.collectionId);
    setRequestName(req.name);
    setMethod(req.method || "GET");
    setUrl(req.url || "");
    setQueryRows(req.params?.length ? req.params : [{ enabled: true, key: "", value: "" }]);
    setHeaderRows(req.headers?.length ? req.headers : [{ enabled: true, key: "Accept", value: "application/json" }]);
    setAuthType(req.auth?.type || "none");
    setBodyMode(req.body?.mode || "json");
    setBodyText(req.body?.content || "");
    setAssertions(req.assertions?.length ? req.assertions : [{ type: "status_equals", target: "", expected: "200" }]);
    setError("");
  };

  const handleDeleteSavedRequest = async (id, e) => {
    e.stopPropagation();
    await api.delete(`/requests/${id}`);
    if (savedRequestId === id) setSavedRequestId(null);
    loadSidebarData();
  };

  // Environment CRUD
  const handleCreateEnv = async () => {
    const name = window.prompt("New environment name (e.g. Development, Production):");
    if (!name || !name.trim()) return;
    const res = await api.post("/environments", {
      name: name.trim(),
      variables: envDraftVars.filter((v) => v.key?.trim()),
    });
    setActiveEnvId(res.environment._id);
    flashNotice(`Environment "${name.trim()}" created.`);
    loadSidebarData();
  };

  const handleSaveEnv = async () => {
    if (!activeEnvId) return handleCreateEnv();
    await api.patch(`/environments/${activeEnvId}`, {
      variables: envDraftVars.filter((v) => v.key?.trim()),
    });
    flashNotice("Environment variables saved.");
    loadSidebarData();
  };

  const handleDeleteEnv = async () => {
    if (!activeEnvId || !window.confirm("Delete active environment?")) return;
    await api.delete(`/environments/${activeEnvId}`);
    setActiveEnvId("");
    loadSidebarData();
  };

  // History actions
  const handleClearHistory = async () => {
    if (!window.confirm("Clear all request history?")) return;
    await api.delete("/history");
    setHistory([]);
    flashNotice("History cleared.");
  };

  const handleDeleteHistoryItem = async (id, e) => {
    e.stopPropagation();
    await api.delete(`/history/${id}`);
    setHistory((prev) => prev.filter((h) => h._id !== id));
  };

  const formattedBody = useMemo(() => {
    if (!result?.response?.body) return "";
    if (!viewRaw && result.response.isJson) {
      try {
        return JSON.stringify(JSON.parse(result.response.body), null, 2);
      } catch {
        return result.response.body;
      }
    }
    return result.response.body;
  }, [result, viewRaw]);

  const responseHeadersList = useMemo(
    () => Object.entries(result?.response?.headersRedacted || {}),
    [result]
  );

  const cookiesList = useMemo(() => {
    const val = result?.response?.headersRedacted?.["set-cookie"];
    if (!val) return [];
    return Array.isArray(val) ? val : [String(val)];
  }, [result]);

  const filteredCollections = collections.filter(
    (c) =>
      c.name.toLowerCase().includes(filterText.toLowerCase()) ||
      (c.requests || []).some((r) => r.name.toLowerCase().includes(filterText.toLowerCase()))
  );

  const handleCopyBody = async () => {
    if (!formattedBody) return;
    await navigator.clipboard.writeText(formattedBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleExportResult = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = `thunder-${method.toLowerCase()}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(dlUrl);
  };

  const activeHeaderCount = headerRows.filter((h) => h.enabled !== false && h.key.trim()).length;

  return (
    <div className="bg-white border border-pink-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 xl:grid-cols-12 min-h-[680px]">
      {/* 1. LEFT SIDEBAR (Thunder Client style: New Request + Activity / Collections / Env) */}
      <aside className="xl:col-span-3 border-b xl:border-b-0 xl:border-r border-pink-200 bg-pink-50/60 flex flex-col">
        <div className="p-3 border-b border-pink-200 flex items-center justify-between">
          <span className="text-xs font-extrabold tracking-wider uppercase text-pink-700">
            Thunder Client
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCreateCollection}
              className="p-1.5 rounded-lg text-slate-500 hover:text-pink-700 hover:bg-pink-100"
              title="New Collection"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={loadSidebarData}
              className="p-1.5 rounded-lg text-slate-500 hover:text-pink-700 hover:bg-pink-100"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLeft ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={resetNewRequest}
            className="w-full py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            New Request
          </button>
        </div>

        {/* Sidebar Tabs */}
        <div className="grid grid-cols-3 border-y border-pink-200 bg-white text-xs font-semibold">
          {[
            { id: "activity", label: "History" },
            { id: "collections", label: "Collections" },
            { id: "env", label: "Env" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setLeftTab(t.id)}
              className={`py-2.5 border-b-2 transition-colors ${
                leftTab === t.id
                  ? "border-pink-600 text-pink-700 bg-pink-50/70"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Sidebar Body */}
        <div className="flex-1 p-3 overflow-y-auto max-h-[520px] space-y-2.5">
          {leftTab === "collections" && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="filter collections"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-pink-200 bg-white text-xs"
                />
              </div>

              {filteredCollections.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs text-slate-500">No collections yet.</p>
                  <button
                    type="button"
                    onClick={handleCreateCollection}
                    className="px-3 py-1.5 rounded-lg bg-pink-100 text-pink-800 text-xs font-semibold hover:bg-pink-200"
                  >
                    + Create Collection
                  </button>
                </div>
              ) : (
                filteredCollections.map((col) => (
                  <div
                    key={col._id}
                    className="rounded-xl bg-white border border-pink-200 overflow-hidden"
                  >
                    <div className="px-2.5 py-2 bg-pink-50/70 border-b border-pink-100 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setActiveCollectionId(col._id)}
                        className="text-xs font-bold text-slate-800 flex items-center gap-1.5 truncate"
                      >
                        <Folder className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                        {col.name}
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAddFolder(col._id)}
                          className="p-1 text-slate-400 hover:text-pink-700"
                          title="Add folder"
                        >
                          <FolderPlus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRenameCollection(col)}
                          className="p-1 text-slate-400 hover:text-pink-700"
                          title="Rename"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCollection(col._id)}
                          className="p-1 text-slate-400 hover:text-rose-600"
                          title="Delete collection"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {col.folders?.length > 0 && (
                      <div className="px-2.5 py-1 flex flex-wrap gap-1 border-b border-pink-100 bg-pink-50/30">
                        {col.folders.map((f) => (
                          <span
                            key={f._id}
                            className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-pink-100 text-pink-700"
                          >
                            <Folder className="w-2.5 h-2.5" /> {f.name}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="divide-y divide-pink-100">
                      {(col.requests || []).length === 0 ? (
                        <p className="px-3 py-2 text-[11px] text-slate-400">No saved requests</p>
                      ) : (
                        col.requests.map((r) => (
                          <div
                            key={r._id}
                            onClick={() => loadSavedRequest(r)}
                            className={`group flex items-center justify-between gap-2 px-2.5 py-2 cursor-pointer hover:bg-pink-50 ${
                              savedRequestId === r._id ? "bg-pink-100/70" : ""
                            }`}
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${
                                  METHOD_COLORS[r.method] || METHOD_COLORS.GET
                                }`}
                              >
                                {r.method}
                              </span>
                              <span className="text-xs font-medium text-slate-800 truncate">
                                {r.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteSavedRequest(r._id, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {leftTab === "activity" && (
            <>
              {history.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Clear History
                  </button>
                </div>
              )}
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No request history yet.</p>
              ) : (
                history.map((item) => (
                  <div
                    key={item._id}
                    onClick={() => {
                      setRequestName(item.requestName || "History Request");
                      setMethod(item.method || "GET");
                      setUrl(item.url || "");
                    }}
                    className="group p-2.5 rounded-xl bg-white border border-pink-200 hover:border-pink-400 cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                          METHOD_COLORS[item.method] || METHOD_COLORS.GET
                        }`}
                      >
                        {item.method}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-500">
                          {item.statusCode || "ERR"} · {item.durationMs || 0}ms
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistoryItem(item._id, e)}
                          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] font-mono text-slate-700 truncate">{item.url}</p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </>
          )}

          {leftTab === "env" && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                <select
                  value={activeEnvId}
                  onChange={(e) => setActiveEnvId(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white text-xs font-semibold"
                >
                  <option value="">(No saved env)</option>
                  {environments.map((e) => (
                    <option key={e._id} value={e._id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCreateEnv}
                  className="p-1.5 rounded-lg bg-pink-100 text-pink-700 hover:bg-pink-200"
                  title="New environment"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                {activeEnvId && (
                  <button
                    type="button"
                    onClick={handleDeleteEnv}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="Delete environment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Use <code className="text-pink-700 font-semibold">{"{{baseUrl}}"}</code> in URL,
                headers, params, or body. Mark sensitive values with <strong>S</strong>.
              </p>
              <KeyValueEditor
                rows={envDraftVars}
                setRows={setEnvDraftVars}
                keyPlaceholder="key"
                valPlaceholder="value"
                allowSecret
              />
              <button
                type="button"
                onClick={handleSaveEnv}
                className="w-full py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold"
              >
                Save Environment
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* 2. CENTER PANE (Request Builder + Response Viewer) */}
      <div className="xl:col-span-5 flex flex-col border-b xl:border-b-0 xl:border-r border-pink-200">
        <div className="p-3 border-b border-pink-200 bg-white space-y-2">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={requestName}
              onChange={(e) => setRequestName(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent border-b border-transparent focus:border-pink-400 outline-none flex-1 min-w-0"
              aria-label="Request name"
            />
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveRequest}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-100 hover:bg-pink-200 text-pink-800 text-[11px] font-semibold"
            >
              <Save className="w-3 h-3" /> {savedRequestId ? "Update" : "Save"}
            </button>
          </div>

          <div className="flex gap-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-pink-200 bg-pink-50 text-xs font-extrabold text-pink-700"
            >
              {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://api.example.com/users or {{baseUrl}}/users"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-pink-200 bg-white text-xs font-mono text-slate-900"
            />
            <button
              type="button"
              disabled={sending}
              onClick={handleSend}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send
            </button>
          </div>

          {notice && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
              {notice}
            </div>
          )}
          {error && (
            <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}
        </div>

        {/* Request Config Tabs */}
        <div className="flex items-center gap-1 px-3 border-b border-pink-200 bg-pink-50/40 text-xs font-semibold overflow-x-auto">
          {[
            { id: "query", label: "Query" },
            { id: "headers", label: "Headers", badge: activeHeaderCount },
            { id: "auth", label: "Auth" },
            { id: "body", label: "Body" },
            { id: "tests", label: "Tests", badge: assertions.length },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReqTab(t.id)}
              className={`px-3 py-2.5 border-b-2 whitespace-nowrap inline-flex items-center gap-1.5 ${
                reqTab === t.id
                  ? "border-pink-600 text-pink-700"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              {t.label}
              {t.badge > 0 && (
                <span className="px-1.5 rounded-full bg-pink-200/80 text-pink-800 text-[10px]">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="p-4 border-b border-pink-200 min-h-[185px] max-h-[245px] overflow-y-auto bg-white">
          {reqTab === "query" && <KeyValueEditor rows={queryRows} setRows={setQueryRows} />}

          {reqTab === "headers" && (
            <KeyValueEditor
              rows={headerRows}
              setRows={setHeaderRows}
              keyPlaceholder="Header-Name"
              valPlaceholder="value"
            />
          )}

          {reqTab === "auth" && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "none", label: "No Auth" },
                  { id: "bearer", label: "Bearer Token" },
                  { id: "basic", label: "Basic Auth" },
                  { id: "apikey", label: "API Key" },
                ].map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAuthType(a.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      authType === a.id
                        ? "bg-pink-600 text-white border-pink-600"
                        : "bg-white text-slate-600 border-pink-200"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              {authType === "bearer" && (
                <input
                  type="password"
                  value={authToken}
                  onChange={(e) => setAuthToken(e.target.value)}
                  placeholder="Enter Bearer token (redacted in logs)"
                  className="w-full px-3 py-2 rounded-lg border border-pink-200 text-xs font-mono"
                />
              )}
              {authType === "basic" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={authUsername}
                    onChange={(e) => setAuthUsername(e.target.value)}
                    placeholder="Username"
                    className="px-3 py-2 rounded-lg border border-pink-200 text-xs font-mono"
                  />
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Password"
                    className="px-3 py-2 rounded-lg border border-pink-200 text-xs font-mono"
                  />
                </div>
              )}
              {authType === "apikey" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={apiKeyName}
                    onChange={(e) => setApiKeyName(e.target.value)}
                    placeholder="Header name (x-api-key)"
                    className="px-3 py-2 rounded-lg border border-pink-200 text-xs font-mono"
                  />
                  <input
                    type="password"
                    value={authToken}
                    onChange={(e) => setAuthToken(e.target.value)}
                    placeholder="API key value"
                    className="px-3 py-2 rounded-lg border border-pink-200 text-xs font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {reqTab === "body" && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: "none", label: "None" },
                    { id: "json", label: "JSON" },
                    { id: "raw", label: "Raw Text" },
                    { id: "urlencoded", label: "Form URL Encoded" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setBodyMode(m.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                        bodyMode === m.id
                          ? "bg-pink-100 text-pink-800 border-pink-300"
                          : "bg-white text-slate-500 border-pink-100"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {bodyMode === "json" && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        setBodyText(JSON.stringify(JSON.parse(bodyText), null, 2));
                      } catch {
                        setError("Body is not valid JSON.");
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-600"
                  >
                    <Sparkles className="w-3 h-3" /> Format
                  </button>
                )}
              </div>
              {bodyMode !== "none" && (
                <textarea
                  rows={5}
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder={
                    bodyMode === "json"
                      ? '{\n  "title": "hello"\n}'
                      : bodyMode === "urlencoded"
                      ? "key1=value1&key2=value2"
                      : "Raw text payload..."
                  }
                  className="w-full p-2.5 rounded-xl border border-pink-200 font-mono text-xs bg-pink-50/40"
                />
              )}
            </div>
          )}

          {reqTab === "tests" && (
            <div className="space-y-2">
              {assertions.map((a, idx) => (
                <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    value={a.type}
                    onChange={(e) =>
                      setAssertions((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, type: e.target.value } : x))
                      )
                    }
                    className="px-2 py-1.5 rounded-lg border border-pink-200 text-[11px] bg-white"
                  >
                    <option value="status_equals">Response Code equal to</option>
                    <option value="response_time_lt">Response Time &lt; (ms)</option>
                    <option value="header_exists">Header exists</option>
                    <option value="body_contains">Body contains</option>
                    <option value="json_path_equals">JSON path equals</option>
                  </select>
                  {(a.type === "header_exists" || a.type === "json_path_equals") && (
                    <input
                      type="text"
                      value={a.target}
                      onChange={(e) =>
                        setAssertions((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, target: e.target.value } : x))
                        )
                      }
                      placeholder={a.type === "header_exists" ? "content-type" : "data.id"}
                      className="w-28 px-2 py-1.5 rounded-lg border border-pink-200 text-[11px] font-mono"
                    />
                  )}
                  <input
                    type="text"
                    value={a.expected}
                    onChange={(e) =>
                      setAssertions((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, expected: e.target.value } : x))
                      )
                    }
                    placeholder="expected"
                    className="flex-1 min-w-[70px] px-2 py-1.5 rounded-lg border border-pink-200 text-[11px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setAssertions((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setAssertions((prev) => [
                    ...prev,
                    { type: "header_exists", target: "content-type", expected: "present" },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-pink-600"
              >
                <Plus className="w-3.5 h-3.5" /> Add assertion
              </button>
            </div>
          )}
        </div>

        {/* Response Status Bar */}
        <div className="px-4 py-2.5 bg-pink-50 border-b border-pink-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 font-semibold">
            <span className="text-slate-600">
              Status:{" "}
              <span
                className={
                  result
                    ? result.response.statusCode < 400
                      ? "text-emerald-700"
                      : "text-rose-700"
                    : "text-slate-400"
                }
              >
                {result
                  ? `${result.response.statusCode} ${result.response.statusMessage}`
                  : "—"}
              </span>
            </span>
            <span className="text-slate-600">
              Size:{" "}
              <span className="text-pink-700">
                {result ? `${result.response.bytes} Bytes` : "—"}
              </span>
            </span>
            <span className="text-slate-600">
              Time:{" "}
              <span className="text-pink-700">
                {result ? `${result.response.durationMs} ms` : "—"}
              </span>
            </span>
          </div>
          {result && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewRaw((r) => !r)}
                className="px-2 py-0.5 rounded bg-white border border-pink-200 text-[10px] font-bold text-slate-600"
              >
                {viewRaw ? "Pretty" : "Raw"}
              </button>
              <button
                type="button"
                onClick={handleCopyBody}
                className="p-1 rounded hover:bg-pink-200/70 text-slate-600"
                title="Copy body"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleExportResult}
                className="p-1 rounded hover:bg-pink-200/70 text-slate-600"
                title="Export JSON"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              {copied && <span className="text-[10px] font-bold text-emerald-700">Copied!</span>}
            </div>
          )}
        </div>

        {/* Response Tabs */}
        <div className="flex items-center gap-1 px-3 border-b border-pink-200 bg-white text-xs font-semibold">
          {[
            { id: "response", label: "Response" },
            { id: "headers", label: "Headers", badge: responseHeadersList.length },
            { id: "cookies", label: "Cookies", badge: cookiesList.length },
            { id: "results", label: "Results", badge: result?.assertions?.length || 0 },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setResTab(t.id)}
              className={`px-3 py-2 border-b-2 inline-flex items-center gap-1.5 ${
                resTab === t.id
                  ? "border-pink-600 text-pink-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
              {t.badge > 0 && (
                <span className="px-1.5 rounded-full bg-pink-100 text-pink-700 text-[10px]">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 bg-[#17121b] text-slate-100 p-4 overflow-auto max-h-[300px] min-h-[200px] font-mono text-xs">
          {!result ? (
            <p className="text-slate-400 text-center py-12 font-sans">
              Enter any HTTP/HTTPS URL and click <strong>Send</strong> to inspect the response.
            </p>
          ) : resTab === "response" ? (
            <div className="space-y-0.5">
              {formattedBody.split("\n").map((line, i) => (
                <div key={i} className="flex gap-3 leading-5">
                  <span className="w-7 text-right text-slate-500 select-none shrink-0">{i + 1}</span>
                  <span className="whitespace-pre-wrap break-all text-pink-100">{line}</span>
                </div>
              ))}
            </div>
          ) : resTab === "headers" ? (
            <div className="space-y-1.5">
              {responseHeadersList.map(([k, v]) => (
                <div key={k} className="flex gap-3 border-b border-white/10 pb-1">
                  <span className="text-pink-400 w-44 shrink-0 truncate">{k}</span>
                  <span className="text-slate-200 break-all">{String(v)}</span>
                </div>
              ))}
            </div>
          ) : resTab === "cookies" ? (
            cookiesList.length === 0 ? (
              <p className="text-slate-400">No Set-Cookie headers returned.</p>
            ) : (
              <div className="space-y-2">
                {cookiesList.map((c, idx) => (
                  <div key={idx} className="p-2 rounded bg-white/5 break-all text-pink-100">
                    {c}
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-2 font-sans">
              {(result.assertions || []).length === 0 ? (
                <p className="text-slate-400">No assertions configured.</p>
              ) : (
                result.assertions.map((a, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs border ${
                      a.passed
                        ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                        : "bg-rose-500/15 border-rose-400/40 text-rose-200"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {a.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {a.type} {a.target ? `(${a.target})` : ""} → {a.expected}
                    </span>
                    <span className="font-mono text-[11px]">actual: {a.actual}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. RIGHT CLI TERMINAL PANE */}
      <div className="xl:col-span-4 bg-[#120d14] text-slate-200 flex flex-col">
        <div className="px-4 py-2.5 bg-[#1b141f] border-b border-pink-500/20 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-2 font-mono text-pink-300 font-semibold">
            <Terminal className="w-3.5 h-3.5" />
            thunder-cli
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            Env: {activeEnv?.name || "Default"} (Active)
          </span>
        </div>

        <div className="flex-1 p-4 font-mono text-[11px] overflow-auto space-y-3 leading-relaxed">
          <p className="text-pink-400">$ tc &apos;{requestName}&apos;</p>

          {!result ? (
            <p className="text-slate-400">
              Ready. Send any HTTP/HTTPS request to inspect live output &amp; test assertions.
            </p>
          ) : (
            <>
              <div className="space-y-0.5 text-slate-300">
                <p>
                  <span className="text-slate-400">Request URL:</span>{" "}
                  <span className="text-amber-300">
                    {result.request.method} — {result.request.url}
                  </span>
                </p>
                <p>
                  <span className="text-slate-400">Environment:</span>{" "}
                  <span className="text-emerald-300">{activeEnv?.name || "Default"} (Active)</span>
                </p>
                <p className="pt-1 flex flex-wrap gap-3">
                  <span>
                    Status:{" "}
                    <span
                      className={
                        result.response.statusCode < 400
                          ? "text-emerald-400 font-bold"
                          : "text-rose-400 font-bold"
                      }
                    >
                      {result.response.statusCode} {result.response.statusMessage}
                    </span>
                  </span>
                  <span>
                    Size: <span className="text-pink-300">{result.response.bytes} Bytes</span>
                  </span>
                  <span>
                    Time: <span className="text-pink-300">{result.response.durationMs} ms</span>
                  </span>
                </p>
              </div>

              <div>
                <p className="text-slate-400 mb-1">Response</p>
                <pre className="p-3 rounded-lg bg-black/40 border border-pink-500/20 text-pink-100 overflow-x-auto max-h-64 whitespace-pre-wrap break-all">
                  {formattedBody.slice(0, 2000) || "(empty body)"}
                </pre>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-slate-400">Tests Results</p>
                {(result.assertions || []).length === 0 ? (
                  <p className="text-slate-500">No tests defined.</p>
                ) : (
                  result.assertions.map((a, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="text-slate-200 truncate">
                        {a.type.replace(/_/g, " ")} {a.target ? `(${a.target})` : ""} → {a.expected}
                      </span>
                      <span
                        className={`px-3 py-0.5 rounded font-bold text-[10px] uppercase shrink-0 ${
                          a.passed
                            ? "bg-emerald-500/25 text-emerald-300 border border-emerald-400/40"
                            : "bg-rose-500/25 text-rose-300 border border-rose-400/40"
                        }`}
                      >
                        {a.passed ? "Pass" : "Fail"}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
