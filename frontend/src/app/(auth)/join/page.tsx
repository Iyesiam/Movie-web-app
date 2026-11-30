"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserPlus, Wifi } from "lucide-react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { AuthStatus } from "@/lib/types";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { NotHome } from "@/components/layout/NotHome";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";

/** Someone at home makes their own account by proving they know the household code (the home Wi-Fi password). */
export default function JoinPage() {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [away, setAway] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", code: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<AuthStatus>("/auth/status")
      .then(setStatus)
      .catch((err) => err instanceof ApiError && err.status === 403 && setAway(true));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/auth/join", { method: "POST", body: form });
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  if (away) return <NotHome />;
  const hint = status?.joinHint ?? "household code";
  const codeLabel = hint.startsWith("Wi-Fi password") ? "The home Wi-Fi password" : "The household code";

  return (
    <AuthCard title="Create your account" subtitle="For everyone at home: your own list, and MovieNest remembers where you left off.">
      {status && !status.selfSignup ? (
        <div className="space-y-4">
          <p className="rounded-2xl bg-subtle p-4 text-sm text-ink-2">Making your own account is switched off. Ask the owner to add you, or to switch it on.</p>
          <BackToSignIn />
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Your name" autoComplete="name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Field
            label="Choose a password (at least 10 characters)"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <div className="rounded-2xl bg-subtle p-4">
            <div className="mb-3 flex items-center gap-2">
              <IconCircle icon={Wifi} size="md" tone="brand" />
              <p className="text-sm text-ink-2">To show you live here: {hint.startsWith("Wi-Fi password") ? `the ${hint}` : "the code the owner gave you"}.</p>
            </div>
            <Field label={codeLabel} type="password" autoComplete="off" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <FormError message={error} />
          <Button type="submit" icon={UserPlus} size="lg" busy={busy} className="w-full">
            Create my account
          </Button>
          <BackToSignIn />
        </form>
      )}
    </AuthCard>
  );
}

function BackToSignIn() {
  return (
    <Link href="/login" className="flex items-center justify-center gap-2 rounded-full py-2 text-sm font-medium text-muted hover:text-ink">
      <span className="flex size-6 items-center justify-center rounded-full bg-subtle">
        <ArrowLeft className="size-3.5" aria-hidden />
      </span>
      I already have an account
    </Link>
  );
}
