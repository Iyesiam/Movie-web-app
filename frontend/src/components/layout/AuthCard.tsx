"use client";

import { useId, useState } from "react";
import { Eye, EyeOff, History, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { IconCircle } from "@/components/ui/IconCircle";
import { LogoMark } from "./Logo";

/**
 * The picture half of the sign-in pages: no posters, a drawing in the theme's
 * colours of what MovieNest does (a film playing, picking up where you left
 * off), like HelpDesk's panel. Hidden on phones, where the form has the whole screen.
 */
function AuthArt() {
  return (
    <div
      className="relative hidden flex-col justify-between gap-6 overflow-hidden rounded-[24px] bg-night p-6 md:flex"
      style={{
        background:
          "radial-gradient(110% 80% at 12% 8%, color-mix(in oklab, var(--color-brand) 85%, transparent) 0%, transparent 55%), radial-gradient(90% 70% at 95% 75%, #6d3fd6 0%, transparent 60%), #120f16",
      }}
    >
      <div className="flex w-fit items-center gap-2.5 rounded-full bg-black/35 py-1.5 pr-4 pl-1.5 backdrop-blur-md">
        <LogoMark />
        <span className="text-lg font-semibold tracking-tight text-white">MovieNest</span>
      </div>

      {/* a screen, drawn: something playing, with the place you stopped, and the rows below it */}
      <div className="mx-auto w-full max-w-[360px]" aria-hidden>
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-white/80">
          <History className="size-3.5" /> Continue watching
        </p>
        <div className="rounded-[20px] bg-black/45 p-3 shadow-pop ring-1 ring-white/15 backdrop-blur-sm">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[14px] bg-gradient-to-br from-white/20 via-white/5 to-transparent">
            <div className="absolute -bottom-6 -left-6 size-32 rounded-full bg-brand/45 blur-2xl" />
            <span className="flex size-14 items-center justify-center rounded-full bg-white text-night shadow-pop">
              <Play className="ml-1 size-6 fill-current" />
            </span>
          </div>
          <div className="mt-3 flex items-center gap-3 px-1">
            <span className="text-xs font-semibold text-white">S2 · E5</span>
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
              <span className="block h-full w-[62%] rounded-full bg-brand" />
            </span>
            <span className="text-xs text-white/70">24:16</span>
          </div>
        </div>
        {/* cards for the rows: colour only, no posters */}
        <div className="mt-3 grid grid-cols-4 gap-2">
          {["from-brand/80 to-brand/20", "from-white/35 to-white/5", "from-[#6d3fd6]/80 to-[#6d3fd6]/20", "from-white/25 to-white/5"].map((tone, i) => (
            <span key={i} className={cn("aspect-[4/3] rounded-xl bg-gradient-to-b ring-1 ring-white/10", tone)} />
          ))}
        </div>
      </div>

      <div className="px-2 pb-2">
        <p className="text-3xl leading-tight font-semibold tracking-tight text-white">Your movie room</p>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-white/75">Movies, series and anime for everyone at home, each with their own list.</p>
      </div>
    </div>
  );
}

/** The sign-in, setup and join pages: one card in two halves, the pictures beside the form. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden p-3 sm:p-5">
      <div aria-hidden className="absolute inset-0 -z-10 bg-canvas" />
      <div aria-hidden className="absolute -top-40 -left-40 -z-10 size-[520px] rounded-full bg-brand/20 blur-[120px]" />
      <div className="grid w-full max-w-5xl animate-rise gap-3 rounded-[32px] bg-surface p-3 shadow-pop sm:p-4 md:min-h-[600px] md:grid-cols-2">
        <AuthArt />
        <div className="flex items-center justify-center px-2 py-3 sm:px-8 sm:py-8">
          <div className="w-full max-w-sm">
            {/* on phones the picture half is hidden, so the logo sits beside the title */}
            <div className="flex items-center gap-3">
              <span className="md:hidden">
                <LogoMark />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{subtitle}</p>
            <div className="mt-4 sm:mt-6">{children}</div>
          </div>
        </div>
      </div>
    </main>
  );
}

const INPUT = "h-11 w-full rounded-2xl border border-line bg-subtle px-4 text-[15px] text-ink outline-none placeholder:text-faint focus:border-brand focus:bg-surface";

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
