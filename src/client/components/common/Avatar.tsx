import React from "react";

const AVATAR_TONES = [
  { bg: "#0F6B63", fg: "#FFFFFF" },
  { bg: "#3F3F46", fg: "#FFFFFF" },
  { bg: "#15803D", fg: "#FFFFFF" },
  { bg: "#B45309", fg: "#FFFFFF" },
  { bg: "#B91C1C", fg: "#FFFFFF" },
  { bg: "#0369A1", fg: "#FFFFFF" },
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
      className={`${sizes[size]} rounded-full inline-flex items-center justify-center font-bold shrink-0 select-none ring-1 ring-black/10 dark:ring-white/15 ${className}`}
      style={{
        backgroundColor: tone.bg,
        color: tone.fg,
      }}
    >
      {label}
    </span>
  );
};
