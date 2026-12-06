import React, { useState, useEffect } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { Input } from "../../../components/common/Input";
import { useAuth } from "../../../context/AuthContext";
import { useNotification } from "../../../context/NotificationContext";
import { offlineCapableFetch } from "../../../utils/sync";
import { ClassSection } from "../../../../shared/types/class";
import { uploadExcusePhoto } from "../../../localfirst/excusePhoto";

interface ExcuseRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExcuseRequestModal: React.FC<ExcuseRequestModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [reason, setReason] = useState("");
  const [dateOfAbsence, setDateOfAbsence] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [photoBase64, setPhotoBase64] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && user?.role === "STUDENT") {
      fetchStudentClasses();
    }
  }, [isOpen, user]);

  const fetchStudentClasses = async () => {
    try {
      const res = await offlineCapableFetch("/api/classes");
      if (res.ok) {
        const all: ClassSection[] = await res.json();
        const enrolled = all.filter((c) =>
          c.enrolledStudentIds?.includes(user!.id),
        );
        setClasses(enrolled);
        if (enrolled.length > 0) {
          setSelectedClassId(enrolled[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !reason || !dateOfAbsence) {
      showToast("Please fill all required fields", "error");
      return;
    }

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    if (!selectedClass) return;

    setIsSubmitting(true);
    try {
      // Excuse photo separate retrying upload; sync only reference, not bytes.
      const evidenceRef = photoBase64
        ? await uploadExcusePhoto(photoBase64)
        : "";
      const res = await offlineCapableFetch("/api/excuses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: user?.id,
          studentName: user?.name,
          classId: selectedClass.id,
          className: selectedClass.sectionName,
          instructorId: selectedClass.instructorId,
          reason,
          dateOfAbsence,
          evidenceDataUrl: evidenceRef,
        }),
      });

      if (res.ok) {
        showToast("Excuse request submitted successfully", "success");
        onClose();
      } else {
        showToast("Failed to submit excuse", "error");
      }
    } catch {
      showToast("Network error submitting request", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Submit Excuse Request">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="excuse-class"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Select Class
          </label>
          <select
            id="excuse-class"
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full glass-input px-4 py-3 text-body-medium"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.sectionName}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Date of Absence"
          type="date"
          value={dateOfAbsence}
          onChange={(e) => setDateOfAbsence(e.target.value)}
          required
        />

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="excuse-reason"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Reason
          </label>
          <textarea
            id="excuse-reason"
            className="w-full glass-input !min-h-24 px-4 py-3 text-body-medium"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            placeholder="Please detail your reason for absence..."
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="excuse-photo"
            className="text-label-medium text-[var(--color-on-surface)] ml-1"
          >
            Evidence Photo (Optional)
          </label>
          <div className="glass rounded-[var(--radius-md)] p-3">
            <input
              id="excuse-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="block w-full text-sm text-[var(--color-text-muted)]
                file:mr-3 file:py-2 file:px-4
                file:rounded-[var(--radius-pill)] file:border file:border-[var(--color-accent-border)]
                file:text-sm file:font-semibold
                file:bg-[var(--color-accent-tint)] file:text-[var(--color-role-instructor)]
                file:cursor-pointer hover:file:opacity-90"
            />
          </div>
          {photoBase64 && (
            <div
              className="mt-1.5 p-3 rounded-[var(--radius-md)] border text-sm font-medium"
              style={{
                backgroundColor: "var(--color-success-tint)",
                borderColor: "var(--color-success-border)",
                color: "var(--color-status-present)",
              }}
            >
              Photo attached successfully. Note: Attached photos are automatically deleted from records at the end of the day.
            </div>
          )}
        </div>

        <hr className="divider-fade" aria-hidden="true" />
        <div className="pt-1 flex justify-end gap-2.5">
          <Button
            variant="secondary"
            onClick={onClose}
            type="button"
            className="rounded-[var(--radius-pill)]"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            isLoading={isSubmitting}
            className="rounded-[var(--radius-pill)]"
          >
            Submit Request
          </Button>
        </div>
      </form>
    </Modal>
  );
};
