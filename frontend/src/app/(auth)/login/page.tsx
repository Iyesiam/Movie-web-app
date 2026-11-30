"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { LogIn, UserPlus, UserRound } from "lucide-react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { AuthStatus } from "@/lib/types";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { NotHome } from "@/components/layout/NotHome";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";

function LoginForm({ status }: { status: AuthStatus | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "", remember: true });
  const [busy, setBusy] = useState<"login" | "guest" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const next = () => {
    const to = params.get("next");
    router.replace(to && to.startsWith("/") && !to.startsWith("//") ? to : "/");
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy("login");
    setError(null);
    try {
      await api("/auth/login", { method: "POST", body: form });
      next();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  }

  async function asGuest() {
    setBusy("guest");
    setError(null);
    try {
      await api("/auth/guest", { method: "POST" });
      next();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Field label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <Toggle checked={form.remember} onChange={(remember) => setForm({ ...form, remember })} label="Keep me signed in" description="For 30 days on this device" />
        <FormError message={error} />
        <Button type="submit" icon={LogIn} size="lg" busy={busy === "login"} disabled={busy === "guest"} className="w-full">
          Sign in
        </Button>
      </form>
      {status?.selfSignup && (
        <Link href="/join" className="flex items-center justify-center gap-2 rounded-full py-2 text-sm font-medium text-muted hover:text-ink">
          <span className="flex size-6 items-center justify-center rounded-full bg-subtle">
            <UserPlus className="size-3.5" aria-hidden />
          </span>
          New here? Create your account
        </Link>
      )}
      {status?.guestAccess && (
        <div className="border-t border-line pt-6">
          <p className="mb-3 text-center text-sm text-muted">Just visiting? Watch without an account. Nothing is saved.</p>
          <Button icon={UserRound} variant="secondary" size="lg" busy={busy === "guest"} disabled={busy === "login"} onClick={asGuest} className="w-full">
            Continue as guest
          </Button>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [away, setAway] = useState(false);

  useEffect(() => {
    api<AuthStatus>("/auth/status")
      .then((s) => {
        // A fresh install has no account yet: make it first, on the computer itself
        if (s.needsSetup && s.onThisComputer) router.replace("/setup");
        setStatus(s);
      })
      .catch((err) => err instanceof ApiError && err.status === 403 && setAway(true));
  }, [router]);

  if (away) return <NotHome />;
  return (
    <AuthCard title="Welcome back" subtitle="Sign in to pick up where you left off.">
      <Suspense>
        <LoginForm status={status} />
      </Suspense>
    </AuthCard>
  );
}
