"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Laptop, Lock, Mail, Sparkles, UserRound } from "lucide-react";
import type { AuthStatus } from "@/lib/types";
import { IconCircle } from "@/components/ui/IconCircle";
import { api, errorMessage } from "@/lib/api";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";

/** First run only: makes the owner's account. Afterwards the server refuses and this sends you to sign in. */
export default function SetupPage() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elsewhere, setElsewhere] = useState(false);

  useEffect(() => {
    api<AuthStatus>("/auth/status")
      .then((s) => (!s.needsSetup ? router.replace("/login") : setElsewhere(!s.onThisComputer)))
      .catch(() => undefined);
  }, [router]);

  if (elsewhere)
    return (
      <AuthCard title="Not set up yet" subtitle="MovieNest is set up once, on the computer it runs on.">
        <div className="flex items-center gap-3 rounded-2xl bg-subtle p-4">
          <IconCircle icon={Laptop} size="xl" tone="brand" />
          <p className="text-sm text-ink-2">Open http://localhost:3020 on that computer to make the owner&rsquo;s account. Then come back here to sign in.</p>
        </div>
      </AuthCard>
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/auth/setup", { method: "POST", body: form });
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Set up MovieNest" subtitle="This is your own movie room. Make your account; nobody else can sign up after you.">
      <form onSubmit={submit} className="space-y-4">
        <Field icon={UserRound} label="Your name" autoComplete="name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        <Field icon={Mail} label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field icon={Lock}
          label="Password (at least 10 characters)"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <FormError message={error} />
        <Button type="submit" icon={Sparkles} size="lg" busy={busy} className="w-full">
          Create my account
        </Button>
      </form>
    </AuthCard>
  );
}
