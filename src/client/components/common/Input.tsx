import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({ label, error, icon, className = "", id, ...props }) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="text-label-medium text-[var(--color-on-surface)] ml-1">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {icon && (
          <div className="absolute left-4 text-[var(--color-text-muted)] shrink-0 pointer-events-none z-10" aria-hidden="true">
            {icon}
          </div>
        )}
        <input
          id={inputId}
          className={`w-full glass-input px-4 py-3 text-body-medium ${icon ? "pl-11" : ""} ${
            error ? "!border-[var(--color-danger-border)]" : ""
          } ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-[0.8125rem] text-[var(--color-error)] font-medium ml-1 mt-0.5">
          {error}
        </p>
      )}
    </div>
  );
};
