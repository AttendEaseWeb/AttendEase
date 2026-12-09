import { offlineCapableFetch } from "../../../utils/sync";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "../../../hooks/useDebounce";
import { User } from "../../../../shared/types/auth";
import { Avatar } from "../../../components/common/Avatar";
import { Badge } from "../../../components/common/Badge";
import { Button } from "../../../components/common/Button";
import { EmptyState } from "../../../components/common/EmptyState";
import { MenuSheet } from "../../../components/common/MenuSheet";
import { Modal } from "../../../components/common/Modal";
import {
  ChevronRight,
  Copy,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useNotification } from "../../../context/NotificationContext";
import { isPlaceholderStudentEmail } from "../../../../shared/utils/student";
import { getNoResultsCopy } from "../../../utils/viewState";

interface UserTableProps {
  users: User[];
  onUserDeleted?: () => void;
}

export const UserTable: React.FC<UserTableProps> = ({
  users,
  onUserDeleted,
}) => {
  const { showToast } = useNotification();
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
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
    if (!window.confirm(`Delete account "${u.name}" (${u.studentId || u.email})?`)) return;
    try {
      const res = await offlineCapableFetch(`/api/users/${u.id}`, {
        method: "DELETE",
      });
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
        u.studentId?.toLowerCase().includes(query) ||
        (!isPlaceholderStudentEmail(u.email) && u.email.toLowerCase().includes(query)) ||
        (u.parentPhone && u.parentPhone.toLowerCase().includes(query)) ||
        (u.parentEmail && u.parentEmail.toLowerCase().includes(query));
      const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, debouncedSearchTerm, roleFilter]);

  const roleBadgeVariant = (role: User["role"]) =>
    role === "ADMIN" ? "rose" : role === "INSTRUCTOR" ? "indigo" : "emerald";

  const roleLabel = (role: User["role"]) =>
    role === "STUDENT"
      ? "Student"
      : role === "INSTRUCTOR"
        ? "Instructor"
        : "Admin";

  const clearFilters = () => {
    setSearchTerm("");
    setRoleFilter("ALL");
  };

  const noResults = getNoResultsCopy(debouncedSearchTerm, "No matching accounts");

  if (users.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)] pointer-events-none z-10"
            aria-hidden="true"
          />
          <input
            id="users-search"
            ref={searchInputRef}
            type="text"
            aria-label="Search users"
            placeholder="Search by name, LRN, phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full glass-input !rounded-[var(--radius-pill)] !min-h-12 pl-10 pr-4 py-2 text-body-medium"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
          className="hidden sm:block glass-input !rounded-[var(--radius-pill)] !min-h-11 text-body-medium px-4 py-2"
        >
          <option value="ALL">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="INSTRUCTOR">Instructor</option>
          <option value="STUDENT">Student</option>
        </select>

        <button
          type="button"
          onClick={() => setIsFilterSheetOpen(true)}
          aria-label="Filters"
          aria-expanded={isFilterSheetOpen}
          className="sm:hidden press min-h-12 min-w-12 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-pill)] bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)] text-[0.8125rem] font-semibold"
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" /> Filter
        </button>
      </div>

      {/* Mobile Bottom Sheet Filter */}
      <MenuSheet
        open={isFilterSheetOpen}
        onClose={() => setIsFilterSheetOpen(false)}
        title="Filter directory"
      >
        <div className="space-y-3 pt-1">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by role"
            className="w-full glass-input px-4 py-2.5 text-body-medium"
          >
            <option value="ALL">All roles</option>
            <option value="ADMIN">Admin</option>
            <option value="INSTRUCTOR">Instructor</option>
            <option value="STUDENT">Student</option>
          </select>
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsFilterSheetOpen(false)}
            className="w-full rounded-[var(--radius-pill)]"
          >
            Show {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </Button>
        </div>
      </MenuSheet>

      {/* Inset Grouped Card Rows (Responsive across 360px-desktop, iOS Settings style) */}
      {filtered.length === 0 ? (
        <EmptyState
          variant="no-results"
          title={noResults.title}
          description={noResults.description}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-[var(--radius-pill)]"
              onClick={clearFilters}
            >
              {noResults.actionLabel}
            </Button>
          }
        />
      ) : (
        <div className="glass-card rounded-[var(--radius-lg)] divide-fade overflow-hidden">
          {filtered.map((u, index) => {
            const secondaryLine = u.parentEmail
              ? `Parent: ${u.parentEmail}${u.parentPhone ? ` · ${u.parentPhone}` : ""}`
              : u.parentPhone
                ? `Parent: ${u.parentPhone}`
                : u.studentId
                  ? `LRN: ${u.studentId}`
                  : u.email;

            return (
              <div
                key={u.id}
                style={{ "--stagger": Math.min(index, 7) } as React.CSSProperties}
                className="stagger-item flex items-center gap-2 pr-2 sm:pr-3 hover:bg-[var(--color-surface-2)]/50 transition-colors duration-[var(--motion-base)] ease-[var(--ease-ios)]"
              >
                <button
                  type="button"
                  onClick={() => setDetailUser(u)}
                  className="press flex-1 min-w-0 p-3.5 sm:p-4 flex items-center gap-3 text-left min-h-[60px] cursor-pointer"
                >
                  <Avatar name={u.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-bold text-[var(--color-on-surface)] truncate">
                        {u.name}
                      </span>
                      {u.gender === "MALE" && (
                        <span
                          className="text-[0.75rem] font-bold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                          style={{
                            backgroundColor: "var(--color-info-tint)",
                            borderColor: "var(--color-info-border)",
                            color: "var(--color-status-excused)",
                          }}
                        >
                          M
                        </span>
                      )}
                      {u.gender === "FEMALE" && (
                        <span
                          className="text-[0.75rem] font-bold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                          style={{
                            backgroundColor: "var(--color-accent-tint)",
                            borderColor: "var(--color-accent-border)",
                            color: "var(--color-role-instructor)",
                          }}
                        >
                          F
                        </span>
                      )}
                    </div>
                    <div className="text-body-small text-[var(--color-text-muted)] truncate mt-0.5">
                      {secondaryLine}
                    </div>
                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      <Badge variant={roleBadgeVariant(u.role)}>
                        {roleLabel(u.role)}
                      </Badge>
                      {u.studentId && (
                        <span className="text-label-small text-[var(--color-text-muted)] font-mono tabular-nums">
                          {u.studentId}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 shrink-0 text-[var(--color-text-subtle)] sm:hidden"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteUser(u)}
                  className="hidden sm:inline-flex press min-h-11 min-w-11 rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-danger-tint)] hover:text-[var(--color-status-absent)] transition-[transform,opacity] items-center justify-center shrink-0 cursor-pointer"
                  title="Delete account"
                  aria-label={`Delete ${u.name}`}
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
      </div>
      )}

      {/* Account Detail Bottom Sheet / Modal */}
      <Modal
        isOpen={!!detailUser}
        onClose={() => setDetailUser(null)}
        title={detailUser ? detailUser.name : ""}
        maxWidth="md"
      >
        {detailUser && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <Avatar name={detailUser.name} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={roleBadgeVariant(detailUser.role)} size="md">
                    {roleLabel(detailUser.role)}
                  </Badge>
                  {detailUser.gender && (
                    <Badge variant="slate" size="sm">
                      {detailUser.gender === "MALE" ? "Male" : "Female"}
                    </Badge>
                  )}
                </div>
                <div className="text-body-small text-[var(--color-text-muted)] truncate mt-1">
                  {isPlaceholderStudentEmail(detailUser.email)
                    ? `LRN: ${detailUser.studentId ?? "—"}`
                    : detailUser.email}
                </div>
              </div>
            </div>

            <dl className="bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] rounded-[var(--radius-md)] divide-fade px-4 text-body-small">
              <div className="flex justify-between py-2.5 gap-3">
                <dt className="text-[var(--color-text-muted)]">Role</dt>
                <dd className="font-semibold text-[var(--color-on-surface)]">
                  {detailUser.role}
                </dd>
              </div>
              {detailUser.studentId && (
                <div className="flex justify-between py-2.5 gap-3">
                  <dt className="text-[var(--color-text-muted)]">
                    LRN / Student ID
                  </dt>
                  <dd className="font-mono tabular-nums text-[var(--color-on-surface)]">
                    {detailUser.studentId}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-[var(--color-text-muted)] shrink-0">
                  Account ID
                </dt>
                <dd className="flex items-center gap-1 min-w-0">
                  <span className="font-mono text-[var(--color-on-surface)] truncate">
                    {detailUser.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyId(detailUser.id)}
                    className="press min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-[var(--color-primary)] hover:bg-[var(--color-accent-tint)] cursor-pointer shrink-0"
                    aria-label="Copy account ID"
                  >
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  </button>
                </dd>
              </div>
              {detailUser.parentEmail && (
                <div className="flex justify-between py-2.5 gap-4">
                  <dt className="text-[var(--color-text-muted)] shrink-0">
                    Parent email
                  </dt>
                  <dd className="text-[var(--color-on-surface)] truncate">
                    {detailUser.parentEmail}
                  </dd>
                </div>
              )}
              {detailUser.parentPhone && (
                <div className="flex justify-between py-2.5 gap-4">
                  <dt className="text-[var(--color-text-muted)] shrink-0">
                    Parent phone
                  </dt>
                  <dd className="text-[var(--color-on-surface)] tabular-nums">
                    {detailUser.parentPhone}
                  </dd>
                </div>
              )}
            </dl>

            <Button
              type="button"
              variant="danger"
              icon={<Trash2 className="w-4 h-4" />}
              onClick={() => {
                const u = detailUser;
                setDetailUser(null);
                void handleDeleteUser(u);
              }}
              className="w-full rounded-[var(--radius-pill)]"
            >
              Delete account
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};
