"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Lock, LogIn, Mail, UserPlus, UserRound } from "lucide-react";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { AuthStatus } from "@/lib/types";
import { AuthCard, Field, FormError } from "@/components/layout/AuthCard";
import { NotHome } from "@/components/layout/NotHome";
import { Button, ButtonLink } from "@/components/ui/Button";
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
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <Field icon={Mail} label="Email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <div>
          <Field icon={Lock} label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="mt-1.5 flex justify-end">
            <Link href="/reset-password" className="text-xs font-medium text-muted hover:text-brand">
              Forgot password?
            </Link>
          </div>
        </div>
        <Toggle checked={form.remember} onChange={(remember) => setForm({ ...form, remember })} label="Keep me signed in" description="30 days on this device" />
        <FormError message={error} />
        <Button type="submit" icon={LogIn} size="lg" busy={busy === "login"} disabled={busy === "guest"} className="w-full">
          Sign in
        </Button>
      </form>
      {(status?.selfSignup || status?.guestAccess) && (
        <div>
          <div className="flex items-center gap-3 text-xs font-medium text-faint" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className={`mt-4 grid gap-2 ${status.selfSignup && status.guestAccess ? "grid-cols-2" : "grid-cols-1"}`}>
            {status.selfSignup && (
              <ButtonLink href="/join" icon={UserPlus} variant="secondary" className="w-full">
                Create account
              </ButtonLink>
            )}
            {status.guestAccess && (
              <Button icon={UserRound} variant="secondary" busy={busy === "guest"} disabled={busy === "login"} onClick={asGuest} className="w-full">
                Watch as guest
              </Button>
            )}
          </div>
          {status.guestAccess && <p className="mt-2 text-center text-xs text-muted">Guests can watch; nothing is saved.</p>}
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
