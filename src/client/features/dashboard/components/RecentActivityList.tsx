import React from "react";
import { motion } from "motion/react";
import { AttendanceRecord } from "../../../../shared/types/attendance";
import { Badge } from "../../../components/common/Badge";
import { StatusChip } from "../../../components/common/StatusChip";
import { Avatar } from "../../../components/common/Avatar";
import { formatDateTime } from "../../../../shared/utils/date";

interface RecentActivityListProps {
  records: AttendanceRecord[];
}

const IOS_EASE = [0.2, 0, 0, 1] as const;

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: IOS_EASE } },
};

export const RecentActivityList: React.FC<RecentActivityListProps> = ({
  records,
}) => {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="surface-card rounded-[var(--radius-lg)] divide-fade overflow-hidden"
    >
      {records.length === 0 ? (
        <div className="p-8 text-center italic text-[var(--color-text-muted)] text-body-small">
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
              whileHover={{ x: 2 }}
              key={record.id}
              className="flex items-center justify-between gap-3 p-4 min-h-14 hover:bg-[var(--color-surface-2)]/50 transition-colors duration-[var(--motion-base)] ease-[var(--ease-ios)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={record.studentName} size="md" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-label-large text-[var(--color-on-surface)] truncate">
                      {record.studentName}
                    </span>
                    <Badge variant={isJHS ? "success" : "primary"}>
                      {record.gradeLevel ? `Grade ${record.gradeLevel}` : code}
                    </Badge>
                  </div>
                  <p className="text-body-small text-[var(--color-text-muted)] mt-0.5 truncate tabular-nums">
                    <strong className="font-semibold text-[var(--color-on-surface-variant)]">{section}</strong> ({record.subject || code}) • {formatDateTime(record.checkInTime)}
                  </p>
                </div>
              </div>

              <StatusChip status={record.status} />
            </motion.div>
          );
        })
      )}
    </motion.div>
  );
};
