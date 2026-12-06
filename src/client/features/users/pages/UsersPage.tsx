import { offlineCapableFetch } from "../../../utils/sync";
import { motion } from "motion/react";
import React, { useEffect, useState } from "react";
import { User } from "../../../../shared/types/auth";
import { UserTable } from "../components/UserTable";
import { AddUserModal } from "../components/AddUserModal";
import { Card } from "../../../components/common/Card";
import { useNotification } from "../../../context/NotificationContext";
import { RefreshCw, UserPlus, Users } from "lucide-react";
import { Button } from "../../../components/common/Button";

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
 <motion.div className="space-y-6" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
 <div className="relative overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-7 shadow-[var(--card-highlight),var(--shadow-glow)]">
 
 <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
 <div className="flex items-start gap-5">
 <div className="p-3.5 bg-[var(--color-primary-container)] text-[var(--color-primary)] rounded-2xl ring-1 ring-[var(--color-primary)]/25 flex-shrink-0">
 <Users className="w-7 h-7" />
 </div>
 <div>
 <h1 className="text-display-small font-bold text-[var(--color-on-surface)] tracking-tight">
 User Directory
 </h1>
 <p className="text-body-medium text-[var(--color-text-muted)] mt-1.5 max-w-2xl leading-relaxed">
 Registered students, course instructors, and administrative accounts.
 </p>
 </div>
 </div>

 <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
 <Button
 variant="outline"
 size="sm"
 onClick={fetchUsers}
 icon={<RefreshCw className="w-4 h-4" />}
 >
 Refresh
 </Button>
 <Button
 variant="primary"
 onClick={() => setIsAddUserOpen(true)}
 icon={<UserPlus className="w-4 h-4" />}
 className="rounded-full shadow-expressive-sm"
 >
 Add Student Account
 </Button>
 </div>
 </div>
 </div>

 <Card
 title="User Roster"
 subtitle="Manage system accounts and student details"
 >
 <UserTable users={users} onUserDeleted={fetchUsers} />
 </Card>

 <AddUserModal
 isOpen={isAddUserOpen}
 onClose={() => setIsAddUserOpen(false)}
 onUserAdded={fetchUsers}
 />
 </motion.div>
 );
};
