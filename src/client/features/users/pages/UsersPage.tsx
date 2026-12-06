import { offlineCapableFetch } from "../../../utils/sync";
import { motion } from "motion/react";
import React, { useEffect, useState } from "react";
import { User } from "../../../../shared/types/auth";
import { UserTable } from "../components/UserTable";
import { AddUserModal } from "../components/AddUserModal";
import { useNotification } from "../../../context/NotificationContext";
import { RefreshCw, UserPlus } from "lucide-react";
import { Button } from "../../../components/common/Button";
import { Skeleton } from "../../../components/common/Skeleton";
import { PageHeader } from "../../../components/layout/PageHeader";

const IOS_EASE = [0.32, 0.72, 0, 1] as const;

export const UsersPage: React.FC = () => {
  const { showToast } = useNotification();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await offlineCapableFetch("/api/users");
      if (res.ok) setUsers(await res.json());
    } catch {
      showToast("Error loading user directory", "error");
    } finally {
      setIsLoading(false);
    }
  };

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
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddUserOpen(true)}
            icon={<UserPlus className="w-4 h-4" />}
            className="rounded-full"
          >
            Add
          </Button>
        }
        menu={[
          {
            label: "Refresh",
            icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />,
            onClick: fetchUsers,
          },
        ]}
      />

      <section aria-label="User roster" className="space-y-3">
        <h2 className="text-[0.875rem] font-semibold text-[var(--color-text-muted)]">
          All accounts
        </h2>
        {isLoading ? (
          <div
            role="status"
            aria-label="Loading accounts"
            className="glass-card rounded-[var(--radius-lg)] divide-fade p-4 space-y-3"
          >
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : (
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
