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
    "inline-flex min-h-12 items-center justify-center font-semibold transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-[var(--motion-fast)] ease-out active:scale-[0.98] transform-gpu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] rounded-2xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none select-none";

  const sizeStyles = {
    sm: "px-4 py-2 text-[0.875rem] gap-1.5",
    md: "px-6 py-2.5 text-[0.875rem] gap-2",
    lg: "px-8 py-3.5 text-[1rem] gap-2.5",
  };

  const variantStyles = {
    primary:
      "gradient-primary text-[var(--color-on-primary)] shadow-[var(--elevation-2)] hover:brightness-110",
    secondary:
      "bg-[var(--color-surface-2)] text-[var(--color-on-surface)] border border-[var(--color-border)] hover:border-[var(--color-primary)]",
    tonal:
      "bg-[var(--color-primary-container)] text-[var(--color-on-primary-container)] hover:brightness-105",
    outline:
      "border border-[var(--color-border)] text-[var(--color-primary)] hover:bg-[var(--color-surface-2)]",
    danger:
      "bg-[var(--color-error)] text-[var(--color-on-error)] shadow-[var(--elevation-1)] hover:brightness-110",
    ghost:
      "text-[var(--color-primary)] hover:bg-[var(--color-surface-2)]",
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
