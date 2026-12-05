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
    if (!evidence) { setSignedUrl(null); return; }
    if (isPassThroughUrl(evidence)) { setSignedUrl(evidence); return; } // legacy base64/public
    if (evidence.startsWith("excuses/")) {
      // private bucket reference -> short-lived signed URL (no public access)
      offlineCapableFetch(`/api/excuses/photo?reference=${encodeURIComponent(evidence)}`)
        .then((r) => r.json())
        .then((b) => { if (!cancelled) setSignedUrl(b?.signedUrl ?? null); })
        .catch(() => { if (!cancelled) setSignedUrl(null); });
      return () => { cancelled = true; };
    }
    setSignedUrl(evidence);
  }, [evidence]);

  if (!excuse) return null;

  const imgSrc = signedUrl ?? (evidence && isPassThroughUrl(evidence) ? evidence : undefined);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Excuse Request: ${excuse.studentName}`}>
      <div className="space-y-4">
        <div>
          <h4 className="text-sm font-bold text-gray-500">Date of Absence</h4>
          <p>{excuse.dateOfAbsence}</p>
        </div>
        <div>
          <h4 className="text-sm font-bold text-gray-500">Reason</h4>
          <p className="p-3 bg-gray-50 dark:bg-zinc-800 rounded-md mt-1">{excuse.reason}</p>
        </div>
        {evidence && (
          <div>
            <h4 className="text-sm font-bold text-gray-500 mb-2">Evidence Photo</h4>
            {imgSrc ? (
              <img src={imgSrc} alt="Excuse Evidence" className="max-w-full rounded-md border" />
            ) : (
              <p className="text-xs text-m3-sys-light-on-surface-variant">Loading evidence…</p>
            )}
          </div>
        )}
        <div className="pt-4 flex justify-end">
          <Button variant="outline" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
};
