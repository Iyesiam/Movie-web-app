"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { IconCircle } from "@/components/ui/IconCircle";
import { LogoMark } from "./Logo";

/** The sign-in and setup pages: one card in the middle of a dark, poster-lit room. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden p-4">
      <div aria-hidden className="absolute inset-0 -z-10 bg-canvas" />
      <div aria-hidden className="absolute -top-40 -left-40 -z-10 size-[520px] rounded-full bg-brand/25 blur-[120px]" />
      <div aria-hidden className="absolute -right-40 -bottom-40 -z-10 size-[520px] rounded-full bg-brand/15 blur-[120px]" />
      <div className="w-full max-w-md animate-rise rounded-[32px] bg-surface p-8 shadow-pop sm:p-10">
        <LogoMark size="lg" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

const INPUT = "h-12 w-full rounded-2xl border border-line bg-subtle px-4 text-[15px] text-ink outline-none placeholder:text-faint focus:border-brand focus:bg-surface";

export function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  if (input.type === "password") return <PasswordField label={label} {...input} />;
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-2">{label}</span>
      <input {...input} className={INPUT} />
    </label>
  );
}

/** A password box with a button to show or hide what was typed. */
function PasswordField({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-2">
        {label}
      </label>
      <div className="relative">
        <input {...input} id={id} type={visible ? "text" : "password"} className={`${INPUT} pr-14`} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full transition-transform active:scale-95"
        >
          <IconCircle icon={visible ? EyeOff : Eye} size="lg" tone={visible ? "brand" : "surface"} />
        </button>
      </div>
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
      {message}
    </p>
  );
}
