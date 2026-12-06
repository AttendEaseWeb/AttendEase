import React, { useEffect, useState } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { ExcuseRequest } from "../../../../shared/types/attendance";
import { offlineCapableFetch } from "../../../utils/sync";

interface ViewExcuseModalProps {
  isOpen: boolean;
  onClose: () => void;
  excuse: ExcuseRequest | null;
}

function isPassThroughUrl(v: string): boolean {
  return v.startsWith("data:") || v.startsWith("http://") || v.startsWith("https://");
}

export const ViewExcuseModal: React.FC<ViewExcuseModalProps> = ({
  isOpen,
  onClose,
  excuse,
}) => {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const evidence = excuse?.evidenceDataUrl;

  useEffect(() => {
    let cancelled = false;
    if (!evidence) {
      setSignedUrl(null);
      return;
    }
    if (isPassThroughUrl(evidence)) {
      setSignedUrl(evidence);
      return;
    }
    if (evidence.startsWith("excuses/")) {
      offlineCapableFetch(`/api/excuses/photo?reference=${encodeURIComponent(evidence)}`)
        .then((r) => r.json())
        .then((b) => {
          if (!cancelled) setSignedUrl(b?.signedUrl ?? null);
        })
        .catch(() => {
          if (!cancelled) setSignedUrl(null);
        });
      return () => {
        cancelled = true;
      };
    }
    setSignedUrl(evidence);
  }, [evidence]);

  if (!excuse) return null;

  const imgSrc = signedUrl ?? (evidence && isPassThroughUrl(evidence) ? evidence : undefined);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Excuse Request: ${excuse.studentName}`}>
      <div className="space-y-4">
        <div className="glass-card rounded-[var(--radius-md)] p-4">
          <h4 className="text-label-small uppercase tracking-wider text-[var(--color-text-muted)]">
            Date of Absence
          </h4>
          <p className="text-body-medium font-semibold text-[var(--color-on-surface)] mt-1 tabular-nums">
            {excuse.dateOfAbsence}
          </p>
        </div>
        <div className="glass-card rounded-[var(--radius-md)] p-4">
          <h4 className="text-label-small uppercase tracking-wider text-[var(--color-text-muted)]">
            Reason
          </h4>
          <p className="text-body-medium text-[var(--color-on-surface)] mt-1">{excuse.reason}</p>
        </div>
        {evidence && (
          <div className="glass-card rounded-[var(--radius-md)] p-4">
            <h4 className="text-label-small uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
              Evidence Photo
            </h4>
            {imgSrc ? (
              <img
                src={imgSrc}
                alt="Excuse Evidence"
                className="max-w-full rounded-[var(--radius-md)] border border-[var(--glass-border)]"
              />
            ) : (
              <p className="text-[0.8125rem] text-[var(--color-text-muted)]">Loading evidence…</p>
            )}
          </div>
        )}
        <div className="pt-4 relative flex justify-end">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <Button variant="secondary" onClick={onClose} className="rounded-[var(--radius-pill)]">
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
};
