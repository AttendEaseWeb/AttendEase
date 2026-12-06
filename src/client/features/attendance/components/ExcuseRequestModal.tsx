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
 const [dateOfAbsence, setDateOfAbsence] = useState(new Date().toISOString().split("T")[0]);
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
 const enrolled = all.filter(c => c.enrolledStudentIds?.includes(user!.id));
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

 const selectedClass = classes.find(c => c.id === selectedClassId);
 if (!selectedClass) return;

 setIsSubmitting(true);
 try {
 // Excuse photo separate retrying upload; sync only reference, not bytes.
 const evidenceRef = photoBase64 ? await uploadExcusePhoto(photoBase64) : "";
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
 evidenceDataUrl: evidenceRef
 })
 });

 if (res.ok) {
 showToast("Excuse request submitted successfully", "success");
 onClose();
 } else {
 showToast("Failed to submit excuse", "error");
 }
 } catch (err) {
 showToast("Network error submitting request", "error");
 } finally {
 setIsSubmitting(false);
 }
 };

 return (
 <Modal isOpen={isOpen} onClose={onClose} title="Submit Excuse Request">
 <form onSubmit={handleSubmit} className="space-y-4">
 <div>
 <label htmlFor="excuse-class" className="block text-[0.875rem] font-semibold text-[var(--color-on-surface)] mb-1">Select Class</label>
 <select
 id="excuse-class"
 value={selectedClassId}
 onChange={(e) => setSelectedClassId(e.target.value)}
 className="w-full min-h-12 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3 text-body-medium text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
 >
 {classes.map(c => (
 <option key={c.id} value={c.id}>{c.sectionName}</option>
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

 <div>
 <label htmlFor="excuse-reason" className="block text-[0.875rem] font-semibold text-[var(--color-on-surface)] mb-1">Reason</label>
 <textarea
 id="excuse-reason"
 className="w-full min-h-24 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-2)] px-4 py-3 text-body-medium text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
 value={reason}
 onChange={(e) => setReason(e.target.value)}
 required
 placeholder="Please detail your reason for absence..."
 />
 </div>

 <div>
 <label htmlFor="excuse-photo" className="block text-[0.875rem] font-semibold text-[var(--color-on-surface)] mb-1">Evidence Photo (Optional)</label>
 <input
 id="excuse-photo"
 type="file"
 accept="image/*"
 onChange={handlePhotoUpload}
 className="block w-full text-sm text-[var(--color-text-muted)]
 file:mr-4 file:py-2 file:px-4
 file:rounded-full file:border-0
 file:text-sm file:font-semibold
 file:bg-[var(--color-status-present-bg)] file:text-[var(--color-status-present)]
 hover:file:brightness-95"
 />
 {photoBase64 && (
 <div className="mt-2 text-sm text-[var(--color-status-present)]">Photo attached successfully. Note: Attached photos are automatically deleted from records at the end of the day.</div>
 )}
 </div>

 <div className="sticky bottom-0 z-10 -mx-1 px-1 pt-3 pb-1 bg-[var(--color-surface)] flex justify-end gap-2">
 <Button variant="outline" onClick={onClose} type="button">Cancel</Button>
 <Button variant="primary" type="submit" isLoading={isSubmitting}>Submit Request</Button>
 </div>
 </form>
 </Modal>
 );
};
