import React from "react";
import { triggerHaptic } from "../../utils/haptics";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "tonal" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  icon,
  className = "",
  disabled,
  onClick,
  ...props
}) => {
  const baseStyles =
    "press inline-flex min-h-11 items-center justify-center font-semibold transition-[transform,opacity,background-color,box-shadow] duration-[var(--motion-base)] ease-[var(--ease-ios)] active:scale-[0.96] transform-gpu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] rounded-[var(--radius-md)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none select-none";

  const sizeStyles = {
    sm: "px-4 py-2 text-[0.875rem] gap-1.5",
    md: "px-5 py-2.5 text-[0.875rem] gap-2",
    lg: "px-7 py-3.5 text-[1rem] gap-2.5",
  };

  /* Material 3 Expressive Filled / Elevated / Tonal / Outlined / Danger / Text variants */
  const variantStyles = {
    primary:
      "accent-gradient text-[var(--color-on-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_18px_var(--color-primary-glow)] hover:-translate-y-0.5 hover:brightness-105",
    secondary:
      "bg-[var(--color-surface-2)] border border-[var(--color-outline-variant)] text-[var(--color-on-surface)] shadow-[var(--card-highlight),var(--elevation-1)] hover:bg-[var(--color-surface-3)]",
    tonal:
      "bg-[var(--color-primary-container)] border border-[var(--color-accent-border)] text-[var(--color-on-primary-container)] shadow-[var(--card-highlight)] hover:brightness-105",
    outline:
      "bg-transparent border border-[var(--color-outline)] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-2)]",
    danger:
      "bg-[var(--color-danger-tint)] border border-[var(--color-danger-border)] text-[var(--color-status-absent)] shadow-[var(--card-highlight)] hover:brightness-105",
    ghost:
      "text-[var(--color-primary)] hover:bg-[var(--color-accent-tint)]",
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || isLoading) return;
    triggerHaptic(40);
    if (onClick) onClick(e);
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      disabled={disabled || isLoading}
      onClick={handleClick}
      {...props}
    >
      {isLoading ? (
        <svg
          className="animate-spin -ml-1 mr-2 h-4 w-4 text-current"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : icon ? (
        <span className="shrink-0" aria-hidden="true">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
