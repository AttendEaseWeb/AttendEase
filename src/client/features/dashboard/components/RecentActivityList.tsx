import React from "react";
import { motion } from "motion/react";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { Badge } from "../../../components/common/Badge";
import { formatDateTime } from "../../../../shared/utils/date";
import { UserCheck } from "lucide-react";

interface RecentActivityListProps {
 records: AttendanceRecord[];
}


const container = {
 hidden: { opacity: 0 },
 show: {
 opacity: 1,
 transition: { staggerChildren: 0.05 }
 }
};

const item = {
 hidden: { opacity: 0, x: -10 },
 show: { opacity: 1, x: 0, transition: { duration: 0.2 } }
};

export const RecentActivityList: React.FC<RecentActivityListProps> = ({
 records,
}) => {
 return (
 <motion.div variants={container} initial="hidden" animate="show" className="space-y-3">
 {records.length === 0 ? (
 <div className="p-8 text-center text-[var(--color-text-muted)] text-body-small">
 No recent attendance activity recorded yet.
 </div>
 ) : (
 records.map((record) => {
 const section = record.sectionName || record.courseTitle || "Class";
 const code = record.classCode || record.courseCode || "CLS";
 const isJHS =
 record.category === "JUNIOR_HIGH" || record.gradeLevel <= 10;

 return (
 <motion.div
 variants={item}
 key={record.id}
 className="flex items-center justify-between p-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-2)] hover:bg-[var(--color-surface-2)] transition-[background-color,border-color] duration-200"
 >
 <div className="flex items-center gap-3">
 <div
 className={`p-2.5 rounded-[var(--radius-sm)] shrink-0 shadow-[var(--elevation-1)] ${isJHS ? "bg-[var(--color-status-present-bg)] text-[var(--color-status-present)]" : "bg-[var(--color-primary-container)] text-[var(--color-primary)]"}`}
 >
 <UserCheck className="w-4 h-4" />
 </div>
 <div>
 <div className="flex items-center gap-2 flex-wrap">
 <span className="font-semibold text-label-large text-[var(--color-on-surface)]">
 {record.studentName}
 </span>
 <Badge variant={isJHS ? "success" : "primary"}>
 {record.gradeLevel ? `Grade ${record.gradeLevel}` : code}
 </Badge>
 </div>
 <p className="text-body-small text-[var(--color-text-muted)] mt-1">
 {section} ({record.subject || code}) •{" "}
 {formatDateTime(record.checkInTime)}
 </p>
 </div>
 </div>

 <Badge
 variant={
 record.status === "PRESENT"
 ? "emerald"
 : record.status === "LATE"
 ? "amber"
 : record.status === "EXCUSED"
 ? "purple"
 : "rose"
 }
 >
 {record.status}
 </Badge>
 </motion.div>
 );
 })
 )}
 </motion.div>
 );
};
