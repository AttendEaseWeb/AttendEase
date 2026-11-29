import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  className = "",
  id,
  ...props
}) => {
  const inputId =
    id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="text-label-medium text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface ml-1"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {icon && (
          <div className="absolute left-4 text-m3-sys-light-on-surface-variant dark:text-m3-sys-dark-on-surface-variant shrink-0 pointer-events-none" aria-hidden="true">
            {icon}
          </div>
        )}
        <input
          id={inputId}
          className={`w-full rounded-2xl border border-m3-sys-light-outline-variant/50 dark:border-m3-sys-dark-outline-variant/50 bg-m3-sys-light-surface dark:bg-m3-sys-dark-surface px-4 py-3.5 text-body-medium text-m3-sys-light-on-surface dark:text-m3-sys-dark-on-surface placeholder-m3-sys-light-on-surface-variant dark:placeholder-m3-sys-dark-on-surface-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-m3-sys-light-primary dark:focus-visible:ring-m3-sys-dark-primary shadow-sm transition-[border-color,box-shadow,background-color] ${
            icon ? "pl-11" : ""
          } ${error ? "border-m3-sys-light-error dark:border-m3-sys-dark-error focus-visible:ring-m3-sys-light-error dark:focus-visible:ring-m3-sys-dark-error" : ""} ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
      </div>
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-m3-sys-light-error dark:text-m3-sys-dark-error font-medium ml-1 mt-0.5">
          {error}
        </p>
      )}
    </div>
  );
};
