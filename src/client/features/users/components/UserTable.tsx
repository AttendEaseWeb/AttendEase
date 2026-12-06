import { offlineCapableFetch } from "../../../utils/sync";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "../../../hooks/useDebounce";
import { User } from "../../../../shared/types/auth";
import { Badge } from "../../../components/common/Badge";
import { ChevronRight, Copy, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { useNotification } from "../../../context/NotificationContext";

interface UserTableProps {
  users: User[];
  onUserDeleted?: () => void;
}

export const UserTable: React.FC<UserTableProps> = ({ users, onUserDeleted }) => {
  const { showToast } = useNotification();
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      showToast("Account ID copied", "success");
    } catch {
      showToast("Could not copy ID", "error");
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (!window.confirm(`Delete account "${u.name}" (${u.email})?`)) return;
    try {
      const res = await offlineCapableFetch(`/api/users/${u.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete user");
      showToast(`Deleted account for ${u.name}`, "success");
      onUserDeleted?.();
    } catch (err: any) {
      showToast(err.message || "Error deleting account", "error");
    }
  };

  const filtered = useMemo(() => {
    const query = debouncedSearchTerm.toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        u.name.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        (u.parentPhone && u.parentPhone.toLowerCase().includes(query)) ||
        (u.parentEmail && u.parentEmail.toLowerCase().includes(query));
      const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, debouncedSearchTerm, roleFilter]);

  const avatarTones = [
    { from: "var(--color-primary-container)", to: "color-mix(in srgb, var(--color-primary) 40%, var(--color-surface))", fg: "var(--color-on-primary-container)" },
    { from: "var(--color-secondary-container)", to: "color-mix(in srgb, var(--color-secondary) 40%, var(--color-surface))", fg: "var(--color-on-secondary-container)" },
    { from: "var(--color-status-present-bg)", to: "color-mix(in srgb, var(--color-status-present-accent) 40%, var(--color-surface))", fg: "var(--color-status-present)" },
    { from: "var(--color-status-late-bg)", to: "color-mix(in srgb, var(--color-status-late-accent) 40%, var(--color-surface))", fg: "var(--color-status-late)" },
    { from: "var(--color-status-excused-bg)", to: "color-mix(in srgb, var(--color-status-excused-accent) 40%, var(--color-surface))", fg: "var(--color-status-excused)" },
  ];
  const Avatar = ({ name }: { name: string }) => {
    const tone = avatarTones[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % avatarTones.length];
    return (
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center font-bold shrink-0"
        style={{ backgroundImage: `linear-gradient(135deg, ${tone.from}, ${tone.to})`, color: tone.fg }}
      >
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-on-surface-variant)]" />
          <input
            id="users-search"
            ref={searchInputRef}
            type="text"
            aria-label="Search users"
            placeholder="Search by name, email, phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 min-h-12 text-body-medium bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full text-[var(--color-on-surface)] placeholder-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
          className="hidden sm:block min-h-12 text-body-medium bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-full px-4 py-2 text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
        >
          <option value="ALL">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="INSTRUCTOR">Instructor</option>
          <option value="STUDENT">Student</option>
        </select>

        <button
          type="button"
          onClick={() => setIsFilterSheetOpen(true)}
          aria-label="Open role filter"
          aria-expanded={isFilterSheetOpen}
          className="sm:hidden min-h-12 px-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-on-surface)] text-[0.8125rem] font-semibold"
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" /> Filter
        </button>
      </div>

      {isFilterSheetOpen && (
        <div className="sm:hidden fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label="Filter directory">
          <div className="absolute inset-0 bg-[#0e1116]/50" onClick={() => setIsFilterSheetOpen(false)} aria-hidden="true" />
          <div className="relative w-full rounded-t-[var(--radius-lg)] border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[1rem] font-bold text-[var(--color-on-surface)]">Filter directory</h2>
              <button type="button" onClick={() => setIsFilterSheetOpen(false)} className="min-h-11 min-w-11 rounded-full text-[var(--color-text-muted)]" aria-label="Close filters">
                <X className="w-5 h-5 mx-auto" aria-hidden="true" />
              </button>
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="w-full min-h-12 text-body-medium bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-2xl px-4 py-2 text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            >
              <option value="ALL">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="STUDENT">Student</option>
            </select>
            <button type="button" onClick={() => setIsFilterSheetOpen(false)} className="w-full min-h-12 rounded-2xl gradient-primary text-[var(--color-on-primary)] font-semibold active:scale-[0.98] transition-transform">
              Show {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}

      {/* Mobile cards */}
      <div className="min-[640px]:hidden space-y-3">
        {filtered.map((u) => (
          <div key={u.id} className="min-h-14 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--card-highlight),var(--elevation-1)] overflow-hidden">
            <button type="button" onClick={() => setDetailUser(u)} className="w-full p-3 flex items-center gap-3 text-left">
              <Avatar name={u.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[var(--color-on-surface)]">{u.name}</span>
                  {u.gender === "MALE" && <span className="text-[0.8125rem] font-bold px-1.5 py-0.5 rounded bg-[var(--color-surface-variant)] text-[var(--color-on-surface-variant)]">M</span>}
                  {u.gender === "FEMALE" && <span className="text-[0.8125rem] font-bold px-1.5 py-0.5 rounded bg-[var(--color-surface-variant)] text-[var(--color-on-surface-variant)]">F</span>}
                </div>
                <div className="text-body-small text-[var(--color-on-surface-variant)] break-words">{u.email}</div>
                <div className="mt-2 flex items-center gap-2 flex-wrap">
                  <Badge variant={u.role === "ADMIN" ? "rose" : u.role === "INSTRUCTOR" ? "indigo" : "emerald"}>
                    {u.role === "STUDENT" ? "Student" : u.role === "INSTRUCTOR" ? "Instructor" : "Admin"}
                  </Badge>
                  {u.studentId && <span className="text-label-small text-[var(--color-on-surface-variant)] font-mono">{u.studentId}</span>}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
            </button>
          </div>
        ))}
        {filtered.length === 0 && <div className="p-6 text-center text-body-small text-[var(--color-on-surface-variant)]">No users found.</div>}
      </div>

      {/* Desktop table */}
      <div className="hidden min-[640px]:block overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--card-highlight),var(--elevation-1)]">
        <table className="w-full text-left text-body-medium border-collapse">
          <thead>
            <tr className="bg-[var(--color-surface-variant)]/50 text-[var(--color-on-surface-variant)] border-b border-[var(--color-outline-variant)]">
              <th className="p-4 pl-6 font-semibold">Student / Account details</th>
              <th className="p-4 font-semibold">LRN / Code</th>
              <th className="p-4 font-semibold">Account type</th>
              <th className="p-4 pr-6 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-outline-variant)]/60 text-[var(--color-on-surface)]">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-[var(--color-surface-variant)]/25 transition-colors">
                <td className="p-4 pl-6">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} />
                    <div className="flex flex-col min-w-0">
                      <span className="font-semibold flex items-center gap-2">{u.name}</span>
                      <span className="text-label-medium text-[var(--color-on-surface-variant)] truncate">{u.parentEmail ? `Parent Email: ${u.parentEmail} ` : ""}{u.parentPhone ? `Parent Phone: ${u.parentPhone}` : !u.parentEmail && !u.parentPhone ? u.email : ""}</span>
                    </div>
                  </div>
                </td>
                <td className="p-4 font-mono text-[var(--color-on-surface-variant)]">{u.studentId || "—"}</td>
                <td className="p-4">
                  <Badge variant={u.role === "ADMIN" ? "rose" : u.role === "INSTRUCTOR" ? "indigo" : "emerald"}>
                    {u.role === "STUDENT" ? "Student" : u.role === "INSTRUCTOR" ? "Instructor" : "Admin"}
                  </Badge>
                </td>
                <td className="p-4 pr-6 text-right">
                  <button type="button" onClick={() => handleDeleteUser(u)} className="p-2 min-h-11 min-w-11 rounded-full text-[var(--color-on-surface-variant)] hover:bg-[var(--color-error-container)] hover:text-[var(--color-on-error-container)] transition-colors inline-flex items-center justify-center" title="Delete account" aria-label={`Delete ${u.name}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detailUser && (
        <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true" aria-label={`Details for ${detailUser.name}`}>
          <div className="absolute inset-0 bg-[#0e1116]/50" onClick={() => setDetailUser(null)} aria-hidden="true" />
          <div className="relative w-full max-w-lg mx-auto rounded-t-[var(--radius-lg)] border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={detailUser.name} />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-[var(--color-on-surface)] truncate">{detailUser.name}</div>
                <div className="text-body-small text-[var(--color-text-muted)] truncate">{detailUser.email}</div>
              </div>
              <button type="button" onClick={() => setDetailUser(null)} className="min-h-11 min-w-11 rounded-full text-[var(--color-text-muted)]" aria-label="Close details">
                <X className="w-5 h-5 mx-auto" aria-hidden="true" />
              </button>
            </div>
            <dl className="divide-y divide-[var(--color-border)] text-body-small">
              <div className="flex justify-between py-2"><dt className="text-[var(--color-text-muted)]">Role</dt><dd className="font-semibold text-[var(--color-on-surface)]">{detailUser.role}</dd></div>
              {detailUser.studentId && (
                <div className="flex justify-between py-2"><dt className="text-[var(--color-text-muted)]">LRN / Student ID</dt><dd className="font-mono text-[var(--color-on-surface)]">{detailUser.studentId}</dd></div>
              )}
              <div className="flex items-center justify-between gap-3 py-2">
                <dt className="text-[var(--color-text-muted)] shrink-0">Account ID</dt>
                <dd className="flex items-center gap-1 min-w-0">
                  <span className="font-mono text-[var(--color-on-surface)] truncate">{detailUser.id}</span>
                  <button type="button" onClick={() => void copyId(detailUser.id)} className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-primary)]" aria-label="Copy account ID">
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  </button>
                </dd>
              </div>
              {detailUser.parentEmail && (
                <div className="flex justify-between py-2 gap-4"><dt className="text-[var(--color-text-muted)]">Parent email</dt><dd className="text-[var(--color-on-surface)] truncate">{detailUser.parentEmail}</dd></div>
              )}
              {detailUser.parentPhone && (
                <div className="flex justify-between py-2 gap-4"><dt className="text-[var(--color-text-muted)]">Parent phone</dt><dd className="text-[var(--color-on-surface)]">{detailUser.parentPhone}</dd></div>
              )}
            </dl>
            <button
              type="button"
              onClick={() => { const u = detailUser; setDetailUser(null); void handleDeleteUser(u); }}
              className="w-full min-h-12 rounded-2xl bg-[var(--color-error-container)] text-[var(--color-on-error-container)] font-semibold inline-flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete account
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
