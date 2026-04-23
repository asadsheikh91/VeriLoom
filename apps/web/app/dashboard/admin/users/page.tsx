'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type UserListItem = {
  id: string;
  clerkUserId: string;
  username: string | null;
  role: 'INDIVIDUAL' | 'COMPANY' | 'ADMIN';
  displayName: string | null;
  headline: string | null;
  bannedAt: string | null;
  banReason: string | null;
  createdAt: string;
  updatedAt: string;
};

type AdminListUsersResponse = {
  users: UserListItem[];
  limit: number;
  offset: number;
  count: number;
};

type AdminUserDetailResponse = {
  user: {
    id: string;
    clerkUserId: string;
    username: string | null;
    role: string;
    bannedAt: string | null;
    banReason: string | null;
    createdAt: string;
    updatedAt: string;
  };
  profiles: { individual: unknown; company: unknown };
  skillProfiles: Array<{
    track: { id: string; title: string; slug: string };
    verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
    averageScore: number | null;
    completedTaskCount: number;
    lastEvaluatedAt: string | null;
    updatedAt: string;
  }>;
};

export default function AdminUsersDashboard() {
  const { token } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [count, setCount] = useState(0);

  const [role, setRole] = useState<string>('ALL');
  const [limit, setLimit] = useState<number>(20);
  const [offset, setOffset] = useState<number>(0);

  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);

  const query = useMemo(() => {
    const q: Record<string, string | number> = { limit, offset };
    if (role !== 'ALL') q.role = role;
    return q;
  }, [limit, offset, role]);

  const loadUsers = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<AdminListUsersResponse>('/api/admin/users', { token, query });
      setUsers(body.data.users);
      setCount(body.data.count);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to load users');
      setUsers([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, role, limit, offset]);

  const [modBusy, setModBusy] = useState<string | null>(null);

  const loadDetail = async (userId: string) => {
    if (!token) return;
    setSelectedUserId(userId);
    setDetailLoading(true);
    setDetail(null);
    try {
      const body = await apiRequest<AdminUserDetailResponse>(`/api/admin/users/${userId}`, { token });
      setDetail(body.data);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to load user detail');
    } finally {
      setDetailLoading(false);
    }
  };

  const suspendUser = async () => {
    if (!token || !selectedUserId || !detail) return;
    const reason = window.prompt('Suspension reason (optional, shown to user):') ?? '';
    setModBusy('suspend');
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${selectedUserId}/suspend`, {
        method: 'POST',
        token,
        body: { reason: reason.trim() || null }
      });
      await loadUsers();
      await loadDetail(selectedUserId);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Suspend failed');
    } finally {
      setModBusy(null);
    }
  };

  const unsuspendUser = async () => {
    if (!token || !selectedUserId) return;
    setModBusy('unsuspend');
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${selectedUserId}/unsuspend`, {
        method: 'POST',
        token
      });
      await loadUsers();
      await loadDetail(selectedUserId);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Unsuspend failed');
    } finally {
      setModBusy(null);
    }
  };

  const deleteUser = async () => {
    if (!token || !selectedUserId) return;
    if (
      !window.confirm(
        'Permanently delete this user from Clerk and the database? This cannot be undone.'
      )
    ) {
      return;
    }
    setModBusy('delete');
    setError(null);
    try {
      await apiRequest(`/api/admin/users/${selectedUserId}`, { method: 'DELETE', token });
      setSelectedUserId('');
      setDetail(null);
      await loadUsers();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Delete failed');
    } finally {
      setModBusy(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-sm text-fg-muted mt-2">
          Moderation: review accounts, suspend bad actors, or delete users (removes Clerk + local data). You
          cannot moderate other admins or your own account.
        </p>

        <div className="mt-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium" htmlFor="adminRoleFilter">
              Role
            </label>
            <select
              id="adminRoleFilter"
              className="mt-1 border rounded px-3 py-2"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              <option value="ALL">All</option>
              <option value="INDIVIDUAL">INDIVIDUAL</option>
              <option value="COMPANY">COMPANY</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="adminLimit">
              Limit
            </label>
            <input
              id="adminLimit"
              className="mt-1 border rounded px-3 py-2"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              type="number"
              min={1}
              max={100}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="adminOffset">
              Offset
            </label>
            <input
              id="adminOffset"
              className="mt-1 border rounded px-3 py-2"
              value={offset}
              onChange={(e) => setOffset(Number(e.target.value))}
              type="number"
              min={0}
            />
          </div>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 space-y-3">
            {users.length === 0 && <p className="text-sm text-fg-muted">No users found.</p>}
            {users.map((u) => (
              <div key={u.id} className="border rounded p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold">{u.displayName ?? u.username ?? u.clerkUserId}</div>
                  <div className="text-sm text-fg-muted mt-1">
                    {u.role}
                    {u.bannedAt ? (
                      <span className="ml-2 rounded bg-red-500/20 px-2 py-0.5 text-xs font-semibold text-red-300">
                        Suspended
                      </span>
                    ) : null}
                  </div>
                  {u.headline && <div className="text-sm text-fg mt-2">{u.headline}</div>}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => void loadDetail(u.id)}
                    className="rounded px-3 py-2 bg-brand text-brand-fg text-sm"
                  >
                    View
                  </button>
                </div>
              </div>
            ))}

            <div className="text-sm text-fg-muted">
              Returned {users.length} users (server count = {count}).
            </div>
          </div>
        )}

        {selectedUserId && (
          <div className="mt-8 border rounded p-4">
            <div className="font-semibold">User detail</div>
            {detailLoading && <p className="mt-2">Loading...</p>}
            {!detailLoading && detail && (
              <div className="mt-3 space-y-4">
                <div className="text-sm text-fg">
                  <div>
                    <span className="font-medium">IdP user id:</span> {detail.user.clerkUserId}
                  </div>
                  <div>
                    <span className="font-medium">Username:</span> {detail.user.username ?? '-'}
                  </div>
                  <div>
                    <span className="font-medium">Role:</span> {detail.user.role}
                  </div>
                  {detail.user.bannedAt ? (
                    <div className="mt-2 rounded border border-red-500/40 bg-red-500/10 p-2 text-red-200">
                      <span className="font-medium">Suspended</span> since{' '}
                      {formatDateTime(detail.user.bannedAt)}
                      {detail.user.banReason ? (
                        <>
                          <br />
                          Reason: {detail.user.banReason}
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {detail.user.role !== 'ADMIN' ? (
                  <div className="flex flex-wrap gap-2">
                    {!detail.user.bannedAt ? (
                      <button
                        type="button"
                        disabled={Boolean(modBusy)}
                        onClick={() => void suspendUser()}
                        className="rounded px-3 py-2 text-sm font-medium bg-amber-600 text-white hover:bg-amber-500 disabled:opacity-50"
                      >
                        {modBusy === 'suspend' ? '…' : 'Suspend account'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(modBusy)}
                        onClick={() => void unsuspendUser()}
                        className="rounded px-3 py-2 text-sm font-medium bg-emerald-700 text-white hover:bg-emerald-600 disabled:opacity-50"
                      >
                        {modBusy === 'unsuspend' ? '…' : 'Lift suspension'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={Boolean(modBusy)}
                      onClick={() => void deleteUser()}
                      className="rounded px-3 py-2 text-sm font-medium bg-red-700 text-white hover:bg-red-600 disabled:opacity-50"
                    >
                      {modBusy === 'delete' ? '…' : 'Delete account'}
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-fg-muted">Administrator accounts cannot be moderated here.</p>
                )}

                <div>
                  <div className="font-medium">Skill profiles</div>
                  <div className="mt-2 space-y-2">
                    {detail.skillProfiles.length === 0 && (
                      <p className="text-sm text-fg-muted">No skill profiles.</p>
                    )}
                    {detail.skillProfiles.map((p) => (
                      <div key={p.track.id} className="border rounded p-3">
                        <div className="font-medium">{p.track.title}</div>
                        <div className="text-sm text-fg-muted mt-1">
                          {p.verifiedLevel} • Avg {p.averageScore ?? '-'} • Tasks {p.completedTaskCount}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

