import React from "react";

const AVATAR_TONES = [
  { from: "#6366F1", to: "#A855F7", fg: "#F4F6FB" },
  { from: "#3B82F6", to: "#06B6D4", fg: "#F4F6FB" },
  { from: "#10B981", to: "#14B8A6", fg: "#04120D" },
  { from: "#F59E0B", to: "#F97316", fg: "#1C1004" },
  { from: "#EC4899", to: "#FB7185", fg: "#F4F6FB" },
  { from: "#818CF8", to: "#60A5FA", fg: "#0B0E17" },
];

export function getAvatarTone(name: string) {
  const sum = [...(name || "U")].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

export function getInitials(name: string): string {
  const parts = (name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Avatar: React.FC<{
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  singleInitial?: boolean;
  className?: string;
}> = ({ name, size = "md", singleInitial = false, className = "" }) => {
  const tone = getAvatarTone(name);
  const label = singleInitial ? (name || "U").trim().slice(0, 1).toUpperCase() : getInitials(name);
  const sizes = {
    sm: "w-8 h-8 text-[0.75rem]",
    md: "w-10 h-10 text-[0.875rem]",
    lg: "w-12 h-12 text-[1rem]",
    xl: "w-24 h-24 text-[2.25rem]",
  };

  return (
    <span
      aria-hidden="true"
      className={`${sizes[size]} rounded-full inline-flex items-center justify-center font-bold shrink-0 select-none ring-1 ring-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] ${className}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${tone.from}, ${tone.to})`,
        color: tone.fg,
      }}
    >
      {label}
    </span>
  );
};
