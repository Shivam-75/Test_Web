import { useEffect, useState, useCallback } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { api } from "../api/client";

const PAGE_SIZE = 30;

export default function AdminPage() {
  const [page, setPage] = useState(1);
  const queryUrl = `/admin/overview?page=${page}&limit=${PAGE_SIZE}`;
  const cached = api.getCached(queryUrl);
  const [data, setData] = useState(cached);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const hit = api.getCached(queryUrl);
    if (hit) {
      setData(hit);
      setLoading(false);
    } else {
      setLoading(true);
    }
    api
      .get(queryUrl)
      .then((res) => setData(res))
      .catch((err) => {
        if (!hit) setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [queryUrl]);

  useEffect(load, [load]);

  const handleUpdateUser = async (userId, updates) => {
    await api.patch(`/admin/users/${userId}`, updates);
    load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-pink-600" />
        Loading admin panel...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-pink-100 border border-pink-200 text-pink-800">{error}</div>
    );
  }

  const { stats, users = [], pagination } = data;
  const totalUsers = pagination?.totalUsers ?? stats.usersCount ?? users.length;
  const totalPages = pagination?.totalPages ?? 1;
  const startIdx = totalUsers === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(totalUsers, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Panel</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Manage users, roles, and worker health.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-pink-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Users</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.usersCount}</p>
        </div>
        <div className="bg-white border border-pink-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Collections</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{stats.collectionsCount ?? 0}</p>
        </div>
        <div className="bg-white border border-pink-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Active Runs</p>
          <p className="text-2xl font-bold text-pink-600 mt-1">{stats.activeRuns}</p>
        </div>
        <div className="bg-white border border-pink-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500 uppercase font-semibold">Worker Health</p>
          <p className="text-lg font-bold text-emerald-700 mt-1 inline-flex items-center gap-1 capitalize">
            <ShieldCheck className="w-5 h-5" />
            {stats.workerHealth}
          </p>
        </div>
      </div>

      {/* Users */}
      <div className="bg-white border border-pink-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-pink-100 flex items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-900">Users ({totalUsers})</h2>
          <span className="text-xs font-medium text-slate-500">
            Showing {startIdx}–{endIdx} of {totalUsers} (30 / page)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-pink-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-6 py-3 text-left">Name</th>
                <th className="px-6 py-3 text-left">Email</th>
                <th className="px-6 py-3 text-left">Role</th>
                <th className="px-6 py-3 text-left">Status</th>
                <th className="px-6 py-3 text-left">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-6 py-3 font-medium text-slate-900">{u.name}</td>
                  <td className="px-6 py-3 text-slate-600">{u.email}</td>
                  <td className="px-6 py-3">
                    <select
                      value={u.role}
                      onChange={(e) => handleUpdateUser(u._id, { role: e.target.value })}
                      className="px-2.5 py-1 rounded-lg border border-pink-200 bg-white text-xs font-semibold text-pink-700"
                    >
                      <option value="user">User</option>
                      <option value="project_owner">Project Owner</option>
                      <option value="team_member">Team Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-6 py-3">
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u._id, { isActive: !u.isActive })}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        u.isActive !== false
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-300"
                      }`}
                    >
                      {u.isActive !== false ? "Active" : "Disabled"}
                    </button>
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-500">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="px-6 py-3.5 bg-pink-50/60 border-t border-pink-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-600 font-medium">
            Page <strong>{page}</strong> of <strong>{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-pink-200 hover:bg-pink-100 disabled:opacity-40 font-semibold text-slate-700 cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 disabled:opacity-40 font-semibold text-white cursor-pointer"
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
