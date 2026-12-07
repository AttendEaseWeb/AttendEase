import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState, useEffect } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { ClassSection } from "../../../../shared/types/class";
import { UserRole } from "../../../../shared/types/auth";
import { useNotification } from "../../../context/NotificationContext";
import {
  UserPlus,
  Phone,
  User as UserIcon,
  IdCard,
  GraduationCap,
  Mail,
  Lock,
} from "lucide-react";

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserAdded: () => void;
  defaultClassId?: string;
  defaultRole?: UserRole;
}

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150";

export const AddUserModal: React.FC<AddUserModalProps> = ({
  isOpen,
  onClose,
  onUserAdded,
  defaultClassId,
  defaultRole = "STUDENT",
}) => {
  const { showToast } = useNotification();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [selectedClassId, setSelectedClassId] = useState<string>(
    defaultClassId || "",
  );

  const [availableClasses, setAvailableClasses] = useState<ClassSection[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName("");
      setEmail("");
      setPassword("");
      setParentPhone("");
      setParentEmail("");
      setStudentId("");
      setGender("MALE");
      setSelectedClassId(defaultClassId || "");
      fetchClasses();
    }
  }, [isOpen, defaultClassId]);

  const fetchClasses = async () => {
    try {
      const res = await offlineCapableFetch("/api/classes");
      if (res.ok) {
        setAvailableClasses(await res.json());
      }
    } catch {
      console.error("Failed to load class sections");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Please provide Full Name", "error");
      return;
    }

    setIsLoading(true);

    try {
      // 1. Create Student Account
      const res = await offlineCapableFetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          parentPhone: parentPhone.trim() || undefined,
          parentEmail: parentEmail.trim() || undefined,
          role: defaultRole,
          gender,
          studentId: studentId.trim(),
          avatarUrl: DEFAULT_AVATAR,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error?.message || errData.error || "Failed to create student account");
      }

      const createdUser = await res.json();

      // 2. If a Class Section was selected for enrollment, add student to section
      if (selectedClassId) {
        const clsRes = await offlineCapableFetch(
          `/api/classes/${selectedClassId}`,
        );
        if (clsRes.ok) {
          const classData: ClassSection = await clsRes.json();
          const currentEnrolled = classData.enrolledStudentIds || [];
          if (!currentEnrolled.includes(createdUser.id)) {
            const updatedEnrolled = [...currentEnrolled, createdUser.id];
            await offlineCapableFetch(`/api/classes/${selectedClassId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                enrolledStudentIds: updatedEnrolled,
              }),
            });
          }
        }
      }

      showToast(
        `Successfully created student account for "${name}"!`,
        "success",
      );
      onUserAdded();
      onClose();
    } catch (err: any) {
      showToast(err.message || "Error creating user", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Student Account"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1 pb-1">
        {/* Basic Information */}
        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="add-user-name"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <UserIcon
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Full Name
            </label>
            <input
              id="add-user-name"
              type="text"
              required
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-user-email"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <Mail
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Student Email
            </label>
            <input
              id="add-user-email"
              type="email"
              required
              autoComplete="off"
              placeholder="student@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-user-password"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <Lock
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Temporary Password
            </label>
            <input
              id="add-user-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            />
            <p className="text-[0.75rem] text-[var(--color-text-muted)] ml-1">
              Share this with the student — they sign in with their LRN and this
              password.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-user-phone"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <Phone
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Parent/Guardian Phone (Optional)
            </label>
            <input
              id="add-user-phone"
              type="tel"
              placeholder="Phone Number"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-user-parent-email"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <UserIcon
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Parent/Guardian Email (Optional)
            </label>
            <input
              id="add-user-parent-email"
              type="email"
              placeholder="parent@example.com"
              value={parentEmail}
              onChange={(e) => setParentEmail(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            />
          </div>
        </div>

        {/* Academic Details */}
        <div className="space-y-3.5 pt-1">
          <div className="space-y-1.5">
            <label
              htmlFor="add-user-lrn"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <IdCard
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              LRN / Student ID Number
            </label>
            <input
              id="add-user-lrn"
              type="text"
              placeholder="Student ID"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="add-user-class"
              className="text-label-medium font-semibold text-[var(--color-on-surface)] flex items-center gap-1.5 ml-1"
            >
              <GraduationCap
                className="w-4 h-4 text-[var(--color-primary)]"
                aria-hidden="true"
              />
              Class Section (Optional)
            </label>
            <select
              id="add-user-class"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full glass-input px-4 py-2.5 text-body-medium"
            >
              <option value="">-- No Initial Assignment --</option>
              {availableClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Grade {cls.gradeLevel} - {cls.sectionName} (
                  {cls.strand || cls.category})
                </option>
              ))}
            </select>
          </div>
        </div>

        <hr className="divider-fade" aria-hidden="true" />
        {/* Modal Actions */}
        <div className="pt-1 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            className="rounded-[var(--radius-pill)]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
            icon={<UserPlus className="w-4 h-4" />}
            className="rounded-[var(--radius-pill)]"
          >
            Create Student Account
          </Button>
        </div>
      </form>
    </Modal>
  );
};
