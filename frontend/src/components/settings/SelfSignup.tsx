"use client";

import { useEffect, useState } from "react";
import { ChevronDown, KeyRound, UserPlus, Wifi } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { Field, FormError } from "@/components/layout/AuthCard";
import { Badge } from "@/components/ui/Chip";
import { Button } from "@/components/ui/Button";
import { IconCircle } from "@/components/ui/IconCircle";

type State = { on: boolean; hint: string | null };

/**
 * "Create your account" for people at home, with the home Wi-Fi password as the
 * code. The Mac reads the password from its keychain once the owner allows it on
 * screen; only a hash is kept.
 */
export function SelfSignup({ state, onChange }: { state: State; onChange: (s: State) => void }) {
  const [networks, setNetworks] = useState<string[]>([]);
  const [network, setNetwork] = useState("");
  const [busy, setBusy] = useState<"wifi" | "code" | "off" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ownCode, setOwnCode] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    api<{ networks: string[]; suggested: string | null }>("/household/networks")
      .then((r) => {
        setNetworks(r.networks);
        setNetwork(r.suggested ?? r.networks[0] ?? "");
      })
      .catch(() => setOwnCode(true));
  }, []);

  async function run(kind: "wifi" | "code" | "off", call: () => Promise<State>) {
    setBusy(kind);
    setError(null);
    try {
      onChange(await call());
      setCode("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4 rounded-panel bg-subtle p-4">
      <div className="flex flex-wrap items-center gap-2">
        <IconCircle icon={UserPlus} size="lg" tone="brand" />
        <p className="text-sm font-semibold text-ink">Let people at home make their own account</p>
        {state.on ? (
          <Badge icon={Wifi} tone="success" className="ml-auto">
            On · {state.hint}
          </Badge>
        ) : (
          <Badge icon={UserPlus} className="ml-auto">
            Off
          </Badge>
        )}
      </div>
      <p className="text-xs leading-relaxed text-muted">
        The sign-in page shows “Create your account”. Anyone who types the right code becomes a member of the household; you can remove them below. When the Wi-Fi password changes,
        update it here.
      </p>

      {!ownCode && networks.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-56 flex-1">
            <span className="mb-1.5 block text-sm font-medium text-ink-2">Home Wi-Fi network</span>
            <span className="relative block">
              <select value={network} onChange={(e) => setNetwork(e.target.value)} className="h-12 w-full appearance-none rounded-2xl border border-line bg-surface px-4 text-[15px] text-ink outline-none focus:border-brand">
                {networks.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted" aria-hidden />
            </span>
          </label>
          <Button
            icon={Wifi}
            size="lg"
            busy={busy === "wifi"}
            disabled={!network || busy !== null}
            onClick={() => run("wifi", () => api<State>("/household/join-code/wifi", { method: "POST", body: { network } }))}
          >
            Use its Wi-Fi password
          </Button>
        </div>
      )}
      {busy === "wifi" && <p className="text-xs font-medium text-warning">Your Mac is asking to allow access to the saved password: type your Mac password there and click Allow.</p>}

      {ownCode ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run("code", () => api<State>("/household/join-code", { method: "PUT", body: { code } }));
          }}
        >
          <div className="min-w-56 flex-1">
            <Field label="A code of your own (at least 8 characters)" type="password" autoComplete="off" minLength={8} required value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <Button type="submit" icon={KeyRound} size="lg" busy={busy === "code"}>
            Use this code
          </Button>
        </form>
      ) : (
        <button type="button" onClick={() => setOwnCode(true)} className="text-sm font-medium text-brand hover:underline">
          Or type a code of your own instead
        </button>
      )}

      <FormError message={error} />
      {state.on && (
        <Button variant="secondary" busy={busy === "off"} onClick={() => run("off", () => api<State>("/household/join-code", { method: "DELETE" }))}>
          Switch off
        </Button>
      )}
    </div>
  );
}
