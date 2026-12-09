import { motion } from "motion/react";
import React, { useCallback, useEffect, useState } from "react";
import { User } from "../../../../shared/types/auth";
import { UserTable } from "../components/UserTable";
import { AddUserModal } from "../components/AddUserModal";
import { useAuth } from "../../../context/AuthContext";
import { RefreshCw, UserPlus, Users } from "lucide-react";
import { Button } from "../../../components/common/Button";
import { Skeleton } from "../../../components/common/Skeleton";
import { EmptyState } from "../../../components/common/EmptyState";
import { ErrorState } from "../../../components/common/ErrorState";
import { PageHeader } from "../../../components/layout/PageHeader";
import {
  fetchJsonWithTimeout,
  getEmptyStateCopy,
  resolveCollectionViewState,
} from "../../../utils/viewState";

const IOS_EASE = [0.2, 0, 0, 1] as const;

export const UsersPage: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchJsonWithTimeout<User[]>("/api/users");
      setUsers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "Could not load directory accounts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUsers();
    const handleRefresh = () => void fetchUsers();
    window.addEventListener("attendease:synced", handleRefresh);
    return () => window.removeEventListener("attendease:synced", handleRefresh);
  }, [fetchUsers]);

  const viewStatus = resolveCollectionViewState({
    isLoading,
    error,
    totalCount: users.length,
  });
  const emptyCopy = getEmptyStateCopy("directory", user?.role);

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: IOS_EASE }}
    >
      <PageHeader
        title="Directory"
        description="Students, instructors and admin accounts."
        action={
          user?.role === "ADMIN" ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setIsAddUserOpen(true)}
              icon={<UserPlus className="w-4 h-4" />}
              aria-label="Add account"
              className="rounded-[var(--radius-pill)] max-[360px]:px-0 max-[360px]:w-11 max-[360px]:gap-0"
            >
              <span className="hidden min-[361px]:inline">Add</span>
            </Button>
          ) : undefined
        }
        menu={[
          {
            label: "Refresh",
            icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />,
            onClick: () => void fetchUsers(),
          },
        ]}
      />

      <section aria-label="User roster" className="space-y-3">
        {viewStatus === "ready" && (
          <h2 className="text-[0.875rem] font-semibold text-[var(--color-text-muted)]">
            All accounts
          </h2>
        )}

        {viewStatus === "loading" && (
          <div
            role="status"
            aria-label="Loading accounts"
            className="glass-card rounded-[var(--radius-lg)] divide-fade p-4 space-y-3"
          >
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        )}

        {viewStatus === "error" && (
          <ErrorState
            title="Could not load directory"
            message={error || "Failed to fetch accounts."}
            action={
              <Button
                variant="secondary"
                size="sm"
                className="rounded-[var(--radius-pill)]"
                onClick={() => void fetchUsers()}
              >
                Retry
              </Button>
            }
          />
        )}

        {viewStatus === "empty" && (
          <EmptyState
            icon={<Users className="w-6 h-6" aria-hidden="true" />}
            title={emptyCopy.title}
            description={emptyCopy.description}
            action={
              emptyCopy.actionLabel ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<UserPlus className="w-4 h-4" />}
                  className="rounded-[var(--radius-pill)]"
                  onClick={() => setIsAddUserOpen(true)}
                >
                  {emptyCopy.actionLabel}
                </Button>
              ) : undefined
            }
          />
        )}

        {viewStatus === "ready" && (
          <UserTable users={users} onUserDeleted={fetchUsers} />
        )}
      </section>

      <AddUserModal
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        onUserAdded={fetchUsers}
      />
    </motion.div>
  );
};
