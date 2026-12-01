"use client";

import { useId, useState } from "react";
import type { InputHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "./IconCircle";

// Every box in the app: a pill with its icon in a circle; focus glows softly in the accent colour
const CONTROL =
  "w-full border border-line bg-surface text-sm text-ink placeholder:text-faint transition-[border-color,box-shadow,background-color] duration-200 ease-out " +
  "hover:border-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 " +
  "disabled:bg-subtle disabled:text-muted disabled:hover:border-line";

const ICON_GLOW =
  "pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 transition-[color,background-color,transform] duration-200 group-focus-within/field:scale-105 group-focus-within/field:bg-brand-soft group-focus-within/field:text-brand-strong";

/** A labelled text field with its icon; a password one has show / hide. A hint or an error goes under it. */
export function Field({
  label,
  icon,
  hint,
  error,
  className,
  type = "text",
  ...input
}: { label: string; icon: LucideIcon; hint?: React.ReactNode; error?: string | null } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-2">
        {label}
      </label>
      <div className="group/field relative">
        <IconCircle icon={icon} size="md" className={ICON_GLOW} />
        <input
          {...input}
          id={id}
          type={isPassword && visible ? "text" : type}
          aria-invalid={error ? true : input["aria-invalid"]}
          aria-describedby={note}
          className={cn(CONTROL, "h-11 rounded-full pr-4 pl-11", isPassword && "pr-12", (error || input["aria-invalid"] === true) && "border-danger focus:border-danger focus:ring-danger/15")}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-pressed={visible}
            className={cn(
              "absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full transition-colors before:absolute before:-inset-2 before:content-['']",
              visible ? "bg-brand-soft text-brand-strong" : "bg-subtle text-ink-2 hover:bg-line",
            )}
          >
            {visible ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The search box: a pill with the search icon, a clear button once something is typed. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  autoFocus,
  className,
  size = "md",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  autoFocus?: boolean;
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <div className={cn("group/field relative", className)}>
      <IconCircle icon={Search} size={size === "lg" ? "md" : "sm"} className={ICON_GLOW} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        autoFocus={autoFocus}
        className={cn(CONTROL, "rounded-full pr-10 [&::-webkit-search-cancel-button]:appearance-none", size === "lg" ? "h-11 pl-11" : "h-10 pl-10")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear the search"
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-subtle text-ink-2 before:absolute before:-inset-2 before:content-[''] hover:bg-line"
        >
          <X className="size-3" aria-hidden />
        </button>
      )}
    </div>
  );
}
