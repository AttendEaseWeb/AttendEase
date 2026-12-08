import { offlineCapableFetch } from "../../../utils/sync";
import React, { useState, useEffect, useMemo } from "react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { Input } from "../../../components/common/Input";
import { Avatar } from "../../../components/common/Avatar";
import { useNotification } from "../../../context/NotificationContext";
import {
  ClassSection,
  GradeLevel,
  SeniorHighStrand,
} from "../../../../shared/types/class";
import { User } from "../../../../shared/types/auth";
import {
  Check,
  Search,
  Users,
  GraduationCap,
  Trash2,
  Plus,
  X,
  BookOpen,
  UserPlus,
} from "lucide-react";
import { AddUserModal } from "../../users/components/AddUserModal";
import { isPlaceholderStudentEmail } from "../../../../shared/utils/student";

interface ClassFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialClass?: ClassSection | null;
  defaultGradeLevel?: GradeLevel;
  currentUserRole?: string;
  currentUserId?: string;
  currentUserName?: string;
}

const COMMON_JHS_SUBJECTS = [
  "Mathematics",
  "Science",
  "English",
  "Filipino",
  "Araling Panlipunan",
  "MAPEH",
  "ESP",
  "Computer / TLE",
];

const COMMON_SHS_SUBJECTS = [
  "General Mathematics",
  "Oral Communication",
  "Earth & Life Science",
  "General Biology 1",
  "Statistics & Probability",
  "Empowerment Technologies",
  "Physical Education",
  "General Chemistry 1",
  "Practical Research 1",
];

export const ClassFormModal: React.FC<ClassFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialClass,
  defaultGradeLevel = 7,
  currentUserRole,
  currentUserId,
  currentUserName,
}) => {
  const { showToast } = useNotification();

  const [sectionName, setSectionName] = useState("");
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(defaultGradeLevel);
  const [strand, setStrand] = useState<SeniorHighStrand>("STEM");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [newSubjectInput, setNewSubjectInput] = useState("");
  const [instructorName, setInstructorName] = useState("");
  const [description, setDescription] = useState("");

  const [availableStudents, setAvailableStudents] = useState<User[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);

  const [autoDetectedMessage, setAutoDetectedMessage] = useState<string | null>(
    null,
  );

  const detectGradeLevelAndStrand = (text: string) => {
    if (!text || !text.trim()) return null;

    let detectedGrade: GradeLevel | undefined = undefined;
    let detectedStrand: SeniorHighStrand | undefined = undefined;

    const gradeMatch = text.match(/(?:grade|gr\.?|g)[\s\-]*?(1[0-2]|[7-9])\b/i);
    if (gradeMatch) {
      const level = parseInt(gradeMatch[1], 10);
      if (level >= 7 && level <= 12) {
        detectedGrade = level as GradeLevel;
      }
    }

    if (!detectedGrade) {
      const dashMatch = text.match(
        /\b(1[0-2]|[7-9])(?:[\-\s]*([a-zA-Z]+|\b))/i,
      );
      if (dashMatch) {
        const level = parseInt(dashMatch[1], 10);
        if (level >= 7 && level <= 12) {
          detectedGrade = level as GradeLevel;
        }
      }
    }

    const upperText = text.toUpperCase();
    if (upperText.includes("STEM")) detectedStrand = "STEM";
    else if (upperText.includes("ABM")) detectedStrand = "ABM";
    else if (upperText.includes("HUMSS")) detectedStrand = "HUMSS";
    else if (upperText.includes("TVL")) detectedStrand = "TVL";
    else if (upperText.includes("GAS")) detectedStrand = "GAS";

    if (detectedGrade || detectedStrand) {
      return { gradeLevel: detectedGrade, strand: detectedStrand };
    }

    return null;
  };

  const handleAutoDetectGrade = (sName: string) => {
    const result = detectGradeLevelAndStrand(sName);
    if (result) {
      if (result.gradeLevel) {
        setGradeLevel(result.gradeLevel);
      }
      if (result.strand) {
        setStrand(result.strand);
      }
      if (result.gradeLevel && result.strand && result.gradeLevel >= 11) {
        setAutoDetectedMessage(
          `Auto-detected Grade ${result.gradeLevel} (${result.strand})`,
        );
      } else if (result.gradeLevel) {
        setAutoDetectedMessage(`Auto-detected Grade ${result.gradeLevel}`);
      }
    }
  };

  const handleSectionNameChange = (val: string) => {
    setSectionName(val);
    handleAutoDetectGrade(val);
  };

  const handleAddSubject = (subjectName?: string) => {
    const target = (
      subjectName !== undefined ? subjectName : newSubjectInput
    ).trim();
    if (!target) return;
    if (subjects.some((s) => s.toLowerCase() === target.toLowerCase())) {
      showToast(`Subject "${target}" is already added to this section`, "info");
      setNewSubjectInput("");
      return;
    }
    setSubjects((prev) => [...prev, target]);
    setNewSubjectInput("");
  };

  const handleRemoveSubject = (indexToRemove: number) => {
    setSubjects((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const loadStudents = () => {
    offlineCapableFetch("/api/users")
      .then((res) => res.json())
      .then((users: User[]) => {
        const students = users.filter((u) => u.role === "STUDENT");
        setAvailableStudents(students);
      })
      .catch((err) => console.error("Failed to load students", err));
  };

  useEffect(() => {
    if (isOpen) {
      setAutoDetectedMessage(null);
      loadStudents();

      if (initialClass) {
        setSectionName(initialClass.sectionName);
        setGradeLevel(initialClass.gradeLevel);
        setStrand(initialClass.strand || "STEM");
        const initialSubjects =
          initialClass.subjects && initialClass.subjects.length > 0
            ? initialClass.subjects
            : initialClass.subject
              ? [initialClass.subject]
              : [];
        setSubjects(initialSubjects);
        setInstructorName(initialClass.instructorName);
        setDescription(initialClass.description || "");
        setSelectedStudentIds(initialClass.enrolledStudentIds || []);
      } else {
        setSectionName("");
        setGradeLevel(defaultGradeLevel);
        setStrand("STEM");
        setSubjects([]);
        setInstructorName("");
        setDescription("");
        setSelectedStudentIds([]);
      }
    }
  }, [isOpen, initialClass, defaultGradeLevel]);

  const category = gradeLevel <= 10 ? "JUNIOR_HIGH" : "SENIOR_HIGH";

  const handleToggleStudent = (studentId: string) => {
    if (selectedStudentIds.includes(studentId)) {
      setSelectedStudentIds(
        selectedStudentIds.filter((id) => id !== studentId),
      );
    } else {
      setSelectedStudentIds([...selectedStudentIds, studentId]);
    }
  };

  const handleSelectAllStudents = () => {
    if (selectedStudentIds.length === filteredStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(filteredStudents.map((s) => s.id));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sectionName.trim()) {
      showToast("Section name is required", "error");
      return;
    }

    if (subjects.length === 0) {
      showToast("Please add at least one subject to this section", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        sectionName: sectionName.trim(),
        gradeLevel: Number(gradeLevel) as GradeLevel,
        category,
        strand: category === "SENIOR_HIGH" ? strand : undefined,
        subjects,
        instructorId: currentUserId || "u-test-instructor",
        instructorName: instructorName || "Prof. David Miller",
        description,
        enrolledStudentIds: selectedStudentIds,
      };

      const url = initialClass
        ? `/api/classes/${initialClass.id}`
        : "/api/classes";
      const method = initialClass ? "PUT" : "POST";

      const response = await offlineCapableFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Failed to save class section");
      }

      showToast(
        initialClass
          ? "Class section updated successfully!"
          : "New class section created successfully!",
        "success",
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || "An error occurred", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialClass) return;
    if (
      !window.confirm(
        `Are you sure you want to delete class section "${initialClass.sectionName}"?`,
      )
    )
      return;

    setIsSubmitting(true);
    try {
      const response = await offlineCapableFetch(
        `/api/classes/${initialClass.id}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        throw new Error("Failed to delete class section");
      }
      showToast(
        `Class section "${initialClass.sectionName}" deleted successfully`,
        "info",
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast(err.message || "Error deleting class section", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedStudentIdSet = useMemo(
    () => new Set(selectedStudentIds),
    [selectedStudentIds],
  );

  const studentQuery = studentSearchQuery.toLowerCase();
  const filteredStudents = availableStudents.filter(
    (s) =>
      s.name.toLowerCase().includes(studentQuery) ||
      s.email.toLowerCase().includes(studentQuery) ||
      (s.studentId && s.studentId.toLowerCase().includes(studentQuery)),
  );

  const subjectLowerSet = new Set(subjects.map((s) => s.toLowerCase()));
  const suggestedSubjectsList = (
    gradeLevel <= 10 ? COMMON_JHS_SUBJECTS : COMMON_SHS_SUBJECTS
  ).filter((subj) => !subjectLowerSet.has(subj.toLowerCase()));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialClass ? "Edit Class Section" : "Create New Class Section"}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Grade Level & Category Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 glass-card p-4 rounded-[var(--radius-lg)]">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-label-medium text-[var(--color-on-surface)] font-semibold flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[var(--color-primary)]" />
                Grade Level
              </label>
              {autoDetectedMessage && (
                <span
                  className="text-[0.75rem] font-semibold px-2 py-0.5 rounded-[var(--radius-pill)] border"
                  style={{
                    backgroundColor: "var(--color-accent-tint)",
                    borderColor: "var(--color-accent-border)",
                    color: "var(--color-primary)",
                  }}
                >
                  {autoDetectedMessage}
                </span>
              )}
            </div>
            <select
              value={gradeLevel}
              onChange={(e) =>
                setGradeLevel(Number(e.target.value) as GradeLevel)
              }
              className="glass-input w-full px-3.5 py-2.5 text-body-medium font-medium"
            >
              <optgroup label="Junior High School (Grades 7-10)">
                <option value={7}>Grade 7 (Junior High)</option>
                <option value={8}>Grade 8 (Junior High)</option>
                <option value={9}>Grade 9 (Junior High)</option>
                <option value={10}>Grade 10 (Junior High)</option>
              </optgroup>
              <optgroup label="Senior High School (Grades 11-12)">
                <option value={11}>Grade 11 (Senior High)</option>
                <option value={12}>Grade 12 (Senior High)</option>
              </optgroup>
            </select>
          </div>

          {category === "SENIOR_HIGH" ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-label-medium text-[var(--color-on-surface)] font-semibold">
                Senior High Track / Strand
              </label>
              <select
                value={strand}
                onChange={(e) => setStrand(e.target.value as SeniorHighStrand)}
                className="glass-input w-full px-3.5 py-2.5 text-body-medium font-medium"
              >
                <option value="STEM">
                  STEM (Science, Tech, Engineering, Math)
                </option>
                <option value="ABM">
                  ABM (Accountancy, Business, Management)
                </option>
                <option value="HUMSS">
                  HUMSS (Humanities & Social Sciences)
                </option>
                <option value="TVL">
                  TVL (Technical-Vocational-Livelihood)
                </option>
                <option value="GAS">GAS (General Academic Strand)</option>
              </select>
            </div>
          ) : (
            <div className="flex flex-col justify-end">
              <div
                className="px-4 min-h-12 flex items-center rounded-[var(--radius-md)] border text-label-medium font-medium"
                style={{
                  backgroundColor: "var(--color-success-tint)",
                  borderColor: "var(--color-success-border)",
                  color: "var(--color-status-present)",
                }}
              >
                Category:&nbsp;<strong>Junior High School</strong>
              </div>
            </div>
          )}
        </div>

        {/* Section Name & Instructor */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Section Name / Identifier"
            placeholder="Section Name"
            value={sectionName}
            onChange={(e) => handleSectionNameChange(e.target.value)}
            required
          />
          <Input
            label="Instructor / Adviser"
            placeholder="Instructor Name"
            value={instructorName}
            onChange={(e) => setInstructorName(e.target.value)}
          />
        </div>

        {/* Section Subjects Management */}
        <div className="space-y-3 glass-card p-4 rounded-[var(--radius-lg)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h4 className="text-title-small font-semibold text-[var(--color-on-surface)] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--color-primary)]" />
              Subjects under this Section ({subjects.length})
            </h4>
            <span className="text-body-small text-[var(--color-text-muted)]">
              Add subjects for {sectionName || "this section"}
            </span>
          </div>

          <div className="flex gap-2 items-end">
            <label className="flex flex-col gap-1 text-label-small font-semibold text-[var(--color-text-muted)] flex-1">
              Add subject
              <input
                type="text"
                placeholder="Type subject name..."
                value={newSubjectInput}
                onChange={(e) => setNewSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSubject();
                  }
                }}
                className="glass-input flex-1 px-4 py-2.5 text-body-medium"
              />
            </label>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleAddSubject()}
              icon={<Plus className="w-4 h-4" />}
              className="rounded-[var(--radius-pill)] min-h-12"
            >
              Add
            </Button>
          </div>

          {suggestedSubjectsList.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-label-small text-[var(--color-text-muted)] mr-1 font-medium">
                Quick Add:
              </span>
              {suggestedSubjectsList.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleAddSubject(s)}
                  className="press inline-flex items-center gap-1 px-3 py-1 min-h-11 rounded-[var(--radius-pill)] text-label-small glass text-[var(--color-on-surface)] cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[var(--color-primary)]" />
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="pt-2">
            {subjects.length === 0 ? (
              <p
                className="text-body-small p-3 rounded-[var(--radius-md)] border"
                style={{
                  backgroundColor: "var(--color-warning-tint)",
                  borderColor: "var(--color-warning-border)",
                  color: "var(--color-status-late)",
                }}
              >
                No subjects added yet. Add at least one subject for this class section.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {subjects.map((subj, index) => (
                  <span
                    key={`${subj}-${index}`}
                    className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-[var(--radius-pill)] text-label-medium font-medium border"
                    style={{
                      backgroundColor: "var(--color-accent-tint)",
                      borderColor: "var(--color-accent-border)",
                      color: "var(--color-role-instructor)",
                    }}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                    {subj}
                    <button
                      type="button"
                      onClick={() => handleRemoveSubject(index)}
                      className="press min-h-8 min-w-8 inline-flex items-center justify-center rounded-full hover:bg-white/10 text-[var(--color-on-surface)] hover:text-[var(--color-status-absent)] cursor-pointer"
                      title={`Remove ${subj}`}
                      aria-label={`Remove ${subj}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Student Enrollment Section */}
        <div className="space-y-3 glass-card p-4 rounded-[var(--radius-lg)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-title-small font-semibold text-[var(--color-on-surface)] flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--color-primary)]" />
                Enroll Students ({selectedStudentIds.length} Selected)
              </h4>
              <p className="text-body-small text-[var(--color-text-muted)]">
                Select students to assign to this class section.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsAddStudentOpen(true)}
                className="press px-3 min-h-11 rounded-[var(--radius-pill)] border text-label-small font-semibold flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: "var(--color-accent-tint)",
                  borderColor: "var(--color-accent-border)",
                  color: "var(--color-role-instructor)",
                }}
              >
                <UserPlus className="w-3.5 h-3.5" /> New Student
              </button>
              <button
                type="button"
                onClick={handleSelectAllStudents}
                className="press min-h-11 px-2 text-label-small font-semibold text-[var(--color-primary)] hover:underline cursor-pointer"
              >
                {selectedStudentIds.length === filteredStudents.length &&
                filteredStudents.length > 0
                  ? "Deselect All"
                  : "Select All"}
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] pointer-events-none z-10" />
            <input
              id="classform-student-search"
              aria-label="Search students"
              type="text"
              placeholder="Search students by name, email, or ID..."
              value={studentSearchQuery}
              onChange={(e) => setStudentSearchQuery(e.target.value)}
              className="glass-input w-full pl-10 pr-4 py-2 text-body-medium rounded-[var(--radius-pill)]"
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-fade glass rounded-[var(--radius-md)] p-1.5">
            {filteredStudents.length === 0 ? (
              <p className="text-center py-4 text-body-small text-[var(--color-text-muted)]">
                No students found matching search.
              </p>
            ) : (
              filteredStudents.map((student) => {
                const isSelected = selectedStudentIdSet.has(student.id);
                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => handleToggleStudent(student.id)}
                    aria-pressed={isSelected}
                    className={`press w-full flex items-center justify-between p-2.5 min-h-12 rounded-[var(--radius-sm)] cursor-pointer text-left transition-[transform,opacity] ${
                      isSelected ? "bg-[var(--color-accent-tint)]" : "hover:bg-[var(--glass-bg)]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={student.name} size="sm" />
                      <div className="min-w-0">
                        <div className="text-body-medium font-medium text-[var(--color-on-surface)] truncate">
                          {student.name}
                        </div>
                        <div className="text-body-small text-[var(--color-text-muted)] truncate">
                          {isPlaceholderStudentEmail(student.email)
                            ? `LRN: ${student.studentId ?? "—"}`
                            : `${student.email}${student.studentId ? ` • ${student.studentId}` : ""}`}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-[transform,opacity] ${
                        isSelected
                          ? "accent-gradient border-transparent text-[var(--color-on-primary)]"
                          : "border-[var(--glass-border)]"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Section Description */}
        <div className="flex flex-col gap-1.5">
          <label className="text-label-medium text-[var(--color-on-surface)] font-semibold ml-1">
            Class Description & Syllabus Notes
          </label>
          <textarea
            placeholder="Optional section details or curriculum notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="glass-input w-full p-3.5 text-body-medium"
          />
        </div>

        {/* Action buttons */}
        <div className="pt-4 relative flex flex-wrap items-center justify-between gap-3">
          <hr className="divider-fade absolute top-0 inset-x-0" aria-hidden="true" />
          <div>
            {initialClass && (
              <Button
                type="button"
                variant="danger"
                onClick={handleDelete}
                isLoading={isSubmitting}
                icon={<Trash2 className="w-4 h-4" />}
                className="rounded-[var(--radius-pill)]"
              >
                Delete Section
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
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
              {initialClass ? "Save Changes" : "Create Class Section"}
            </Button>
          </div>
        </div>
      </form>

      <AddUserModal
        isOpen={isAddStudentOpen}
        onClose={() => setIsAddStudentOpen(false)}
        onUserAdded={loadStudents}
        defaultRole="STUDENT"
      />
    </Modal>
  );
};
