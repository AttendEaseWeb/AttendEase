import React, { useState } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { Input } from "../../../components/common/Input";
import { Badge } from "../../../components/common/Badge";
import { useAuth } from "../../../context/AuthContext";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { offlineCapableFetch } from "../../../utils/sync";
import { useNotification } from "../../../context/NotificationContext";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  record: AttendanceRecord | null;
  onSuccess: () => void;
}

export const JustificationModal: React.FC<Props> = ({
  isOpen,
  onClose,
  record,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [justification, setJustification] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!record || !user) return null;

  const isStudent = user.role === "STUDENT";
  const hasPending = record.justificationStatus === "PENDING";
  const isResolved =
    record.justificationStatus === "APPROVED" ||
    record.justificationStatus === "REJECTED";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justification.trim()) {
      showToast("Please provide a reason", "error");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await offlineCapableFetch("/api/attendance/justification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId: record.id, justification }),
      });
      if (!res.ok) throw new Error("Failed to submit");
      showToast("Justification submitted successfully", "success");
      onSuccess();
    } catch (err) {
      console.error(err);
      showToast("Error submitting justification", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResolve = async (status: "APPROVED" | "REJECTED") => {
    setIsSubmitting(true);
    try {
      const res = await offlineCapableFetch(
        "/api/attendance/justification/resolve",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recordId: record.id, status }),
        },
      );
      if (!res.ok) throw new Error("Failed to resolve");
      showToast(`Justification ${status.toLowerCase()}`, "success");
      onSuccess();
    } catch (err) {
      console.error(err);
      showToast("Error resolving justification", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusVariant =
    record.justificationStatus === "APPROVED"
      ? "emerald"
      : record.justificationStatus === "REJECTED"
        ? "rose"
        : "amber";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isStudent ? "Submit Absence Justification" : "Review Justification"}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="p-4 glass rounded-[var(--radius-md)] space-y-1">
          <p className="text-body-medium font-bold text-[var(--color-on-surface)]">
            {record.subject} ({record.sectionName})
          </p>
          <p className="text-body-small text-[var(--color-text-muted)] tabular-nums">
            {new Date(record.checkInTime).toLocaleString()}
          </p>
          {!isStudent && (
            <p className="text-body-small font-semibold pt-1.5 text-[var(--color-primary)]">
              Student: {record.studentName}
            </p>
          )}
        </div>

        {isStudent && !hasPending && !isResolved && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Reason for Absence"
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="E.g., Medical emergency, family matter..."
              required
            />
            <hr className="divider-fade" aria-hidden="true" />
            <div className="flex justify-end gap-2.5 pt-1">
              <Button
                variant="secondary"
                type="button"
                onClick={onClose}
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
                Submit
              </Button>
            </div>
          </form>
        )}

        {(hasPending || isResolved) && (
          <div className="space-y-4">
            <div>
              <p className="text-label-small uppercase tracking-wider text-[var(--color-text-subtle)] mb-1.5">
                Submitted Reason
              </p>
              <div className="p-4 glass rounded-[var(--radius-md)] text-body-medium text-[var(--color-on-surface)]">
                {record.justification}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-label-small uppercase tracking-wider text-[var(--color-text-subtle)]">
                Status
              </p>
              <Badge variant={statusVariant} size="md">
                {record.justificationStatus}
              </Badge>
            </div>

            {!isStudent && hasPending && (
              <>
                <hr className="divider-fade" aria-hidden="true" />
                <div className="flex justify-end gap-2.5 pt-1">
                  <Button
                    variant="danger"
                    onClick={() => handleResolve("REJECTED")}
                    disabled={isSubmitting}
                    className="rounded-[var(--radius-pill)]"
                  >
                    Reject
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => handleResolve("APPROVED")}
                    disabled={isSubmitting}
                    className="rounded-[var(--radius-pill)]"
                  >
                    Approve as Excused
                  </Button>
                </div>
              </>
            )}

            {(isStudent || isResolved) && (
              <>
                <hr className="divider-fade" aria-hidden="true" />
                <div className="flex justify-end pt-1">
                  <Button
                    variant="secondary"
                    onClick={onClose}
                    className="rounded-[var(--radius-pill)]"
                  >
                    Close
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
