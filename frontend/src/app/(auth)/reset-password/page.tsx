"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CircleCheck, KeyRound, Lock, LockKeyhole, Mail, Wifi } from "lucide-react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { AuthStatus, User } from "@/lib/types";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { NotHome } from "@/components/layout/NotHome";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";

/**
 * "Forgot password?" with no email: prove you live here with the home Wi-Fi
 * password, choose a new password twice, see it confirmed, and you're in.
 */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [away, setAway] = useState(false);
  const [form, setForm] = useState({ email: "", code: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<User | null>(null);

  useEffect(() => {
    api<AuthStatus>("/auth/status")
      .then(setStatus)
      .catch((err) => err instanceof ApiError && err.status === 403 && setAway(true));
  }, []);

  // after the confirmation, straight in
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => router.replace("/"), 2500);
    return () => clearTimeout(timer);
  }, [done, router]);

  const mismatch = form.confirm.length > 0 && form.confirm !== form.password;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirm) return setError("The two passwords don't match");
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ user: User }>("/auth/reset-password", { method: "POST", body: form });
      setDone(res.user);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (away) return <NotHome />;

  if (done)
    return (
      <AuthCard title="Password changed" subtitle="You're signed in with your new password.">
        <div role="status" className="flex animate-rise flex-col items-center rounded-2xl bg-subtle px-5 py-8 text-center">
          <IconCircle icon={CircleCheck} size="2xl" tone="success" />
          <p className="mt-4 font-semibold text-ink">Welcome back, {done.fullName.split(" ")[0]}</p>
          <p className="mt-1 text-sm text-muted">Your other devices were signed out. Taking you in…</p>
          <Button icon={ArrowRight} className="mt-5" onClick={() => router.replace("/")}>
            Go now
          </Button>
        </div>
      </AuthCard>
    );

  const hint = status?.joinHint ?? "household code";
  const isWifi = hint.startsWith("Wi-Fi password");

  return (
    <AuthCard title="Reset your password" subtitle="Prove you live here, then choose a new password.">
      {status && !status.selfSignup ? (
        <div className="space-y-4">
          <p className="rounded-2xl bg-subtle p-4 text-sm leading-relaxed text-ink-2">
            Resetting your own password is switched off. Ask the owner to set a new one for you in Settings → Household.
          </p>
          <BackToSignIn />
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Field icon={Mail} label="Your email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <div>
            <Field icon={Wifi}
              label={isWifi ? "The home Wi-Fi password" : "The household code"}
              type="password"
              autoComplete="off"
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
              <Wifi className="size-3.5 text-brand" aria-hidden />
              {isWifi ? `The ${hint}.` : "The code the owner gave you."}
            </p>
          </div>
          <Field icon={Lock}
            label="New password (at least 10 characters)"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div>
            <Field icon={LockKeyhole}
              label="Type it again"
              type="password"
              autoComplete="new-password"
              required
              value={form.confirm}
              aria-invalid={mismatch}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
            {mismatch && <p className="mt-1.5 text-xs font-medium text-danger">The two passwords don&rsquo;t match yet.</p>}
          </div>
          <FormError message={error} />
          <Button type="submit" icon={KeyRound} size="lg" busy={busy} disabled={mismatch} className="w-full">
            Change password
          </Button>
          <BackToSignIn />
        </form>
      )}
    </AuthCard>
  );
}

function BackToSignIn() {
  return (
    <Link href="/login" className="flex items-center justify-center gap-2 rounded-full py-1 text-sm font-medium text-muted hover:text-ink">
      <span className="flex size-6 items-center justify-center rounded-full bg-subtle">
        <ArrowLeft className="size-3.5" aria-hidden />
      </span>
      Back to sign in
    </Link>
  );
}
