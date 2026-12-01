"use client";

import { useState } from "react";
import { Check, Copy, House, KeyRound, Lock, Mail, Smartphone, UserPlus, UserRound, UserRoundX, Users, Wifi, WifiOff } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Household as HouseholdData, Member } from "@/lib/types";
import { Card } from "@/components/titles/DetailParts";
import { Field, FormError } from "@/components/layout/AuthCard";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { Confirm } from "@/components/ui/Confirm";
import { IconCircle } from "@/components/ui/IconCircle";
import { Bone } from "@/components/ui/Skeleton";
import { LoadError } from "@/components/ui/States";
import { Toggle } from "@/components/ui/Toggle";
import { SelfSignup } from "./SelfSignup";

const EMPTY = { fullName: "", email: "", password: "" };

function since(date: string | null) {
  if (!date) return "Hasn't signed in yet";
  return `Last signed in ${new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** The owner's side of sharing: the address for other devices, guests, and the roommates' accounts. */
export function Household() {
  const data = useApi<HouseholdData>("/household");
  const [copied, setCopied] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [resetting, setResetting] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  if (data.loading)
    return (
      <div className="space-y-3 rounded-card bg-surface p-6 shadow-card" role="status" aria-label="Loading the household…">
        <Bone className="h-5 w-40" />
        <Bone className="h-12 w-full" />
        <Bone className="h-12 w-full" />
      </div>
    );
  if (data.error || !data.data) return <LoadError message={data.error ?? "Nothing came back."} onRetry={data.reload} />;
  const h = data.data;

  async function setGuests(enabled: boolean) {
    // the switch moves at once, and moves back if the server says no
    setGuestBusy(true);
    data.setData({ ...h, guestAccess: enabled });
    try {
      await api("/household/guest-access", { method: "PUT", body: { enabled } });
    } catch (err) {
      data.setData({ ...h, guestAccess: !enabled });
      setNotice(errorMessage(err));
    } finally {
      setGuestBusy(false);
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      await api("/household/members", { method: "POST", body: form });
      setNotice(`${form.fullName} can now sign in with ${form.email} and the password you chose.`);
      setForm(EMPTY);
      data.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function remove() {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await api(`/household/members/${removing.id}`, { method: "DELETE" });
      setNotice(`${removing.fullName} was removed, with their list and history.`);
      setRemoving(null);
      data.reload();
    } catch (err) {
      setNotice(errorMessage(err));
      setRemoving(null);
    } finally {
      setRemoveBusy(false);
    }
  }

  async function resetPassword(m: Member) {
    try {
      await api(`/household/members/${m.id}/password`, { method: "PUT", body: { password: newPassword } });
      setNotice(`${m.fullName}'s password was changed; they were signed out everywhere.`);
      setResetting(null);
      setNewPassword("");
    } catch (err) {
      setNotice(errorMessage(err));
    }
  }

  return (
    <>
      <Card icon={House} title="Household">
        <div className="space-y-5">
          <div className="rounded-panel bg-subtle p-4">
            <div className="flex flex-wrap items-center gap-2">
              <IconCircle icon={Smartphone} size="lg" tone="brand" />
              <p className="text-sm font-semibold text-ink">Open on phones, TVs and laptops at home</p>
              {h.homeNetwork.onHomeNow ? (
                <Badge icon={Wifi} tone="success" className="ml-auto">
                  On the home Wi-Fi
                </Badge>
              ) : (
                <Badge icon={WifiOff} tone="warning" className="ml-auto">
                  {h.homeNetwork.configured ? "Not on the home Wi-Fi" : "Home Wi-Fi not set"}
                </Badge>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="rounded-xl bg-surface px-3 py-2 text-lg font-semibold tracking-tight text-ink">{h.name}</code>
              <Button
                icon={copied ? Check : Copy}
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(h.name).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  });
                }}
              >
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            {h.address && (
              <p className="mt-2 text-xs text-muted">
                A TV or an older phone that doesn&rsquo;t open it: use <code className="font-semibold text-ink-2">{h.address}</code>
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Type it into the browser on any device on the home Wi-Fi, then add it to the home screen or bookmarks. It works while this computer is on and at home; on this computer, wherever you are.
            </p>
          </div>

          <Toggle
            checked={h.guestAccess}
            disabled={guestBusy}
            onChange={setGuests}
            label="Let visitors watch as guests"
            description={
              h.guestAccess
                ? "The sign-in page shows “Continue as guest”. Guests can watch but nothing is saved. Switching this off signs every guest out."
                : "Visitors need an account to come in."
            }
          />

          <SelfSignup state={h.selfSignup} onChange={(selfSignup) => data.setData({ ...h, selfSignup })} />

          {notice && (
            <p role="status" className="rounded-2xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-strong">
              {notice}
            </p>
          )}
        </div>
      </Card>

      <Card icon={Users} title="People in the house">
        {h.members.length === 0 ? (
          <p className="text-sm text-muted">Nobody else has an account yet. Add your roommates below: each gets their own list and Continue watching.</p>
        ) : (
          <ul className="divide-y divide-line">
            {h.members.map((m) => (
              <li key={m.id} className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong">
                    {m.fullName
                      .split(/\s+/)
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{m.fullName}</span>
                    <span className="block truncate text-xs text-muted">
                      {m.email} · {since(m.lastSignInAt)}
                    </span>
                  </span>
                  <Button icon={KeyRound} variant="ghost" onClick={() => setResetting(resetting === m.id ? null : m.id)}>
                    New password
                  </Button>
                  <Button icon={UserRoundX} variant="ghost" onClick={() => setRemoving(m)}>
                    Remove
                  </Button>
                </div>
                {resetting === m.id && (
                  <form
                    className="mt-3 flex flex-wrap items-end gap-2 rounded-panel bg-subtle p-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      resetPassword(m);
                    }}
                  >
                    <div className="min-w-56 flex-1">
                      <Field icon={Lock} label={`New password for ${m.fullName}`} type="password" autoComplete="new-password" minLength={10} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                    </div>
                    <Button type="submit" icon={Check}>
                      Save password
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="mt-5 space-y-4 rounded-panel bg-subtle p-4">
          <p className="text-sm font-semibold text-ink">Add someone</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field icon={UserRound} label="Name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            <Field icon={Mail} label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <Field icon={Lock} label="Password for them (at least 10 characters)" type="password" autoComplete="new-password" minLength={10} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <FormError message={error} />
          <div className="flex justify-end">
            <Button type="submit" icon={UserPlus} busy={adding}>
              Add to the household
            </Button>
          </div>
        </form>
      </Card>

      {removing && (
        <Confirm
          icon={UserRoundX}
          title={`Remove ${removing.fullName}?`}
          message="Their account, list and history are deleted, and they're signed out on every device. This can't be undone."
          confirmLabel="Remove"
          busy={removeBusy}
          onConfirm={remove}
          onCancel={() => setRemoving(null)}
        />
      )}
    </>
  );
}
