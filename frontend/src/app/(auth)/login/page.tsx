"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "", remember: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A fresh install has no account yet: make it first
  useEffect(() => {
    api<{ needsSetup: boolean }>("/auth/status")
      .then((s) => s.needsSetup && router.replace("/setup"))
      .catch(() => undefined);
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/auth/login", { method: "POST", body: form });
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <Field label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <Toggle checked={form.remember} onChange={(remember) => setForm({ ...form, remember })} label="Keep me signed in" description="For 30 days on this computer" />
      <FormError message={error} />
      <Button type="submit" icon={LogIn} size="lg" busy={busy} className="w-full">
        Sign in
      </Button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthCard title="Welcome back" subtitle="Sign in to pick up where you left off.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
