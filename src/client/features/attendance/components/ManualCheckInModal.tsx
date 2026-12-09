import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState, useEffect } from "react";
import { Modal } from "../../../components/common/Modal";
import { Input } from "../../../components/common/Input";
import { Button } from "../../../components/common/Button";
import { useNotification } from "../../../context/NotificationContext";
import { AttendanceStatus } from "../../../../shared/types/attendance";
import { isPlaceholderStudentEmail } from "../../../../shared/utils/student";

interface ManualCheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ManualCheckInModal: React.FC<ManualCheckInModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { showToast } = useNotification();
  const [sessions, setSessions] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [status, setStatus] = useState<AttendanceStatus>("PRESENT");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchOptions();
    }
  }, [isOpen]);

  const fetchOptions = async () => {
    try {
      const [sRes, uRes] = await Promise.all([
        offlineCapableFetch("/api/sessions"),
        offlineCapableFetch("/api/users"),
      ]);
      if (sRes.ok) {
        const sData = await sRes.json();
        setSessions(sData);
        if (sData.length > 0) setSelectedSessionId(sData[0].id);
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        const students = uData.filter((u: any) => u.role === "STUDENT");
        setUsers(students);
        if (students.length > 0) setSelectedStudentId(students[0].id);
      }
    } catch {
      showToast("Error loading modal options", "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionId || !selectedStudentId) {
      showToast("Please select session and student", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await offlineCapableFetch("/api/attendance/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: selectedSessionId,
          studentId: selectedStudentId,
          status,
          notes,
        }),
      });

      const data = await res.json().catch(() => ({} as Record<string, unknown>));
      if (res.ok && data.queued) {
        showToast("Saved on this device — will sync when reconnected.", "info");
        onSuccess();
        onClose();
      } else if (res.ok) {
        showToast("Manual attendance record added successfully!", "success");
        onSuccess();
        onClose();
      } else {
        throw new Error("Failed to record manual attendance");
      }
    } catch {
      showToast("Error submitting manual entry", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Manual Attendance Override">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="manual-session"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Target Class Session
          </label>
          <select
            id="manual-session"
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="w-full glass-input px-4 py-3 text-body-medium"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.classCode || s.courseCode} - {s.sectionName || s.title} (
                {s.date})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="manual-student"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Select Student
          </label>
          <select
            id="manual-student"
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="w-full glass-input px-4 py-3 text-body-medium"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({isPlaceholderStudentEmail(u.email) ? u.studentId ?? "student" : u.email})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="manual-status"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Status
          </label>
          <select
            id="manual-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
            className="w-full glass-input px-4 py-3 text-body-medium"
          >
            <option value="PRESENT">PRESENT</option>
            <option value="LATE">LATE</option>
            <option value="ABSENT">ABSENT</option>
            <option value="EXCUSED">EXCUSED</option>
          </select>
        </div>

        <Input
          label="Notes / Reason"
          placeholder="e.g. Verified via official excuse slip"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <hr className="divider-fade" aria-hidden="true" />
        <div className="pt-1 flex justify-end gap-2.5">
          <Button
            variant="secondary"
            type="button"
            onClick={onClose}
            className="rounded-[var(--radius-pill)]"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isSubmitting}
            variant="primary"
            className="rounded-[var(--radius-pill)]"
          >
            Save Record
          </Button>
        </div>
      </form>
    </Modal>
  );
};
