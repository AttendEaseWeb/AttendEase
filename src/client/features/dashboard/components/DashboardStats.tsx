import React from "react";
import { motion } from "motion/react";
import { StatCard } from "../../../components/common/StatCard";
import { AttendanceStats } from "../../../../shared/types/attendance";
import { Award, School } from "lucide-react";

interface DashboardStatsProps {
  stats: AttendanceStats | null;
}

const IOS_EASE = [0.2, 0, 0, 1] as const;

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const item = {
  hidden: { opacity: 0, y: 12, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: IOS_EASE } },
};

export const DashboardStats: React.FC<DashboardStatsProps> = ({ stats }) => {
  if (!stats) return null;

  const allZero = ![stats.totalClasses, stats.attendanceRate, stats.juniorHighRate, stats.seniorHighRate].some(Boolean);
  if (allZero) {
    return <p className="text-[0.875rem] text-[var(--color-text-muted)]">No data yet</p>;
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 items-stretch">
      <motion.div variants={item} className="h-full">
        <StatCard
          id="stat-classes-count"
          title="Total Class Sections"
          value={stats.totalClasses || 0}
          subtitle="Junior High & Senior High"
          icon={<School className="w-4 h-4" />}
          color="indigo"
        />
      </motion.div>
      <motion.div variants={item} className="h-full">
        <StatCard
          id="stat-attendance-rate"
          title="Overall Attendance Rate"
          value={stats.attendanceRate ? `${stats.attendanceRate}%` : "No data yet"}
          subtitle="Across eligible sessions"
          icon={<Award className="w-4 h-4" />}
          color="emerald"
          progress={stats.attendanceRate ? stats.attendanceRate : undefined}
        />
      </motion.div>
    </motion.div>
  );
};
