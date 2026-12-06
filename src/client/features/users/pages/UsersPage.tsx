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
import { PageHeader } from "../../../components/layout/PageHeader";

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
 <motion.div className="space-y-6" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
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
        menu={[{ label: "Refresh", icon: <RefreshCw className="w-4 h-4" aria-hidden="true" />, onClick: fetchUsers }]}
      />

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
